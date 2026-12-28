import { calendarDay, takeHistory, type Packet, type SourceKey, type History } from "./rank.ts";

export type Health = { id: string; attempted: number; succeeded: number; failures: number };
export function checkpoint(db: D1Database, id: string, now: number, ok: boolean, previous = 0) {
  return db.prepare(`INSERT INTO source_health(id,attempted,succeeded,failures) VALUES(?,?,?,?)
    ON CONFLICT(id) DO UPDATE SET attempted=excluded.attempted,
    succeeded=MAX(source_health.succeeded,excluded.succeeded),
    failures=CASE WHEN excluded.failures=0 THEN 0 ELSE source_health.failures+1 END
    WHERE excluded.attempted>source_health.attempted`)
    .bind(id, now, ok ? now : previous, ok ? 0 : 1);
}

export function savePositions(db: D1Database, id: SourceKey, packet: Packet) {
  const day = calendarDay(packet.at);
  const positions = takeHistory({}, id, packet)[day];
  return [
    db.prepare(`INSERT INTO board_history(source,day,updated,positions) VALUES(?,?,?,?)
      ON CONFLICT(source,day) DO UPDATE SET updated=excluded.updated,positions=excluded.positions
      WHERE excluded.updated>board_history.updated`)
      .bind(id, day, packet.checked, JSON.stringify(positions)),
    db.prepare("DELETE FROM board_history WHERE day<?")
      .bind(calendarDay(packet.checked - 32 * 86400000)),
  ];
}

export async function historyOf(db: D1Database) {
  const history: History = {};
  const rows = await db.prepare("SELECT day,positions FROM board_history WHERE day>=?")
    .bind(calendarDay(Date.now() - 32 * 86400000)).all<{ day: string; positions: string }>();
  for (const row of rows.results) {
    history[row.day] = { ...history[row.day], ...JSON.parse(row.positions) };
  }
  return history;
}
