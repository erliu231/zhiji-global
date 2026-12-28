import { calendarDay, type Packet, type History } from "./rank.ts";

// A broken parser can still return one plausible row. Keep the previous table
// when most of a comparable dataset vanishes in a single check.
export function acceptable(packet: Packet, previous: Packet, now: number) {
  const count = (p: Packet) => p.rows.filter(r => Object.keys(r.score).length).length;
  const before = count(previous), after = count(packet);
  return after > 0 && (before < 20 || after >= before / 4) && Number.isFinite(packet.at) && packet.at >= previous.at && packet.at <= now + 60000 &&
    packet.rows.length > 0 &&
    (previous.rows.length < 20 || packet.rows.length >= previous.rows.length / 4) &&
    packet.rows.every(row => !!row.id && !!row.name &&
      Object.values(row.score).every(n => Number.isFinite(n) && n >= 0));
}

export function validDay(value: string, now: number) {
  return /^20\d\d-\d\d-\d\d$/.test(value) && value <= calendarDay(now) &&
    Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
}

export function combineHistory(local: History, shared: History, now: number) {
  const result: History = {};
  const since = calendarDay(now - 32 * 86400000);
  for (const source of [local, shared]) {
    for (const [date, positions] of Object.entries(source)) {
      if (date >= since && validDay(date, now)) result[date] = { ...result[date], ...positions };
    }
  }
  return result;
}
