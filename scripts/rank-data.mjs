// Rebuild the compact fallback from public data. No credentials are used.
import fs from "node:fs";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { collectRank, releases, repositories } from "../lib/scores.ts";
import { sources, keys, sourceFor, rankedRows } from "../lib/rank.ts";
const file = "lib/rank-data.json";
const last = fs.existsSync(file)
  ? JSON.parse(fs.readFileSync(file, "utf8"))
  : {};
export async function download(url) {
  const { stdout } = await promisify(execFile)(
    process.platform === "win32" ? "curl.exe" : "curl",
    [
      "-sfL",
      "--proto",
      "=https",
      "--proto-redir",
      "=https",
      "--max-time",
      "18",
      "--max-filesize",
      "8000000",
      url,
    ],
    { maxBuffer: 8500000 },
  );
  return stdout;
}
const out = {};
let failed = 0;
await Promise.all(
  sources.map(async (s) => {
    try {
      out[s] = await collectRank(s, download);
    } catch {
      out[s] = last[s];
      failed++;
      console.warn("Could not update", s);
    }
  }),
);
let batches = Array.from(
  { length: Math.ceil(repositories.length / 5) },
  (_, i) => i,
);
async function group() {
  for (let i; (i = batches.shift()) !== undefined; ) {
    const rs = repositories.slice(i * 5, i * 5 + 5);
    const rows = (
      await Promise.all(
        rs.map(async (p) => {
          try {
            return releases(p, await download(p.url + ".atom"));
          } catch {
            failed++;
            console.warn("Could not update", p.name);
            return last["feed" + i]?.rows.filter((x) => x.id === p.id) ?? [];
          }
        }),
      )
    ).flat();
    out["feed" + i] = { rows, at: Date.now(), checked: Date.now() };
  }
}
await group();
for (const b of keys)
  console.log(b, rankedRows(out[sourceFor(b)].rows, b).length);
console.log(
  "release records",
  Object.keys(out)
    .filter((k) => k.startsWith("feed"))
    .reduce((n, k) => n + out[k].rows.length, 0),
);
if (failed) throw Error("Incomplete sync, previous snapshot kept");
fs.writeFileSync(file, JSON.stringify(out));
