export type Account = {
  key: string;
  admin: boolean;
  byline: string;
  expires?: number;
  signedIn?: boolean;
  linked?: boolean;
};
export const passKey = "zhiji41:browser";
export function browserPass() {
  try {
    return localStorage.getItem(passKey) || "";
  } catch {
    return "";
  }
}
export function passHeaders(): Record<string, string> {
  const value = browserPass();
  return value ? { "X-Zhiji-Pass": value } : {};
}
export const guest: Account = { key: "", admin: false, byline: "" };
let current = guest;

export function setAccountStorage(member: Account) {
  current = member;
}
export function accountHeaders() {
  return { ...passHeaders(), "X-Zhiji-Member": current.key };
}
export function storageKey(prefix: string, name: string) {
  // Only shared editorial data can be read by the offline reader.
  if (
    prefix === "zj:" &&
    (name === "cache" || name === "briefs" || name === "offline")
  )
    return prefix + name;
  if (!current.key) throw Error("Missing account");
  // Personal preferences are isolated by beta identity.
  return prefix + (current.admin ? "" : current.key + ":") + name;
}
export async function fetchAccount() {
  const res = await fetch("/api/session", {
    headers: passHeaders(),
    cache: "no-store",
    signal: AbortSignal.timeout(6000),
  });
  if (!res.ok) throw Error("Session unavailable");
  const data = (await res.json()) as Account;
  if (
    typeof data.key !== "string" ||
    (data.key && !/^[a-f0-9]{64}$/.test(data.key))
  )
    throw Error("Session unavailable");
  return data;
}
