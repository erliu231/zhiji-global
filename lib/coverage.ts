import { groups } from "./catalog.ts";
import { repositories } from "./scores.ts";
import { sources } from "./rank.ts";

const boards = [...sources, ...Array.from({ length: Math.ceil(repositories.length/5) }, (_,i) => "feed"+i)];
// Small fixed groups bound upstream requests per read. No caller-controlled URLs,
// deadlines, force option, content, credentials or user information.
export const sections = [
  ...groups.map((ids, i) => ({ ids: ids.map(String), paths: ["/api/feed?group=" + i] })),
  ...Array.from({length:Math.ceil(boards.length/2)}, (_,i) => {
    const names = boards.slice(2*i, 2*i+2);
    return { ids: names.map(k => "v3-board:"+k), paths: names.map(k => "/api/ranks?source="+k) };
  }),
];

export function sectionIndex(part: string) {
  return /^(0|[1-9]\d?)$/.test(part) && Number(part) < sections.length ? Number(part) : -1;
}

export const claimWindow = `INSERT INTO check_windows(part,started) VALUES(?,?)
  ON CONFLICT(part) DO UPDATE SET started=excluded.started
  WHERE check_windows.started <= excluded.started-1800000`;
