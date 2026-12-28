// Optional scheduler entry point. Never sends cookies, sessions or credentials.
const url = new URL("/api/coverage", process.argv[2] || "http://127.0.0.1:8795");
if (url.username || url.password || (url.protocol !== "https:" && !["127.0.0.1", "localhost"].includes(url.hostname)))
  throw Error("Use a local preview or an HTTPS site address");
async function read(part) {
  const res = await fetch(url + (part === undefined ? "" : "?part="+part), {
    redirect:"error", signal: AbortSignal.timeout(95000),
  });
  if (!res.ok) throw Error("HTTP " + res.status);
  const {parts} = await res.json();
  if (!Array.isArray(parts) || !parts.length || parts.length > 32 ||
    parts.some(row => !Number.isInteger(row.part) || row.part < 0 || row.part >= 32))
    throw Error("Invalid coverage report");
  return parts;
}
const todo = await read();
const errors = [];
async function worker() {
  while(todo.length) {
    const {part} = todo.shift();
    try { await read(part); }
    catch { errors.push(part); }
  }
}
await Promise.all([worker(),worker(),worker()]);
const rows = await read();
const totals = name => rows.reduce((sum,r) => sum+r[name],0);
console.log(JSON.stringify({sections:rows.length,total:totals("total"),verified:totals("verified"),
  repeated:totals("repeated"),checked:rows.filter(r=>r.checked>Date.now()-3600000).length,
  missed:errors, newest:Math.max(...rows.map(r=>r.lastSuccess))}));
if (errors.length || rows.some(r=>r.checked<=Date.now()-3600000) || !totals("verified")) process.exitCode=1;
