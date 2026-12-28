import { env } from "cloudflare:workers";
import { type Invite, validLimit } from "./invites";

// Only digests of the initial links are configured. INSERT OR IGNORE preserves
// revocation and the original expiry on every future request and deployment.
async function insertBatch(db: D1Database, config?: string, match?: string) {
  if (!config) return;
  const rows = typeof config === "string" ? JSON.parse(config) : config;
  if (!Array.isArray(rows)) return;
  const statements = [];
  for (const i of rows as (Omit<Invite, "revoked" | "used"> & {
    digest: string;
  })[]) {
    if (
      (match && match !== i.digest) ||
      !/^[0-9a-f]{64}$/.test(i.digest) ||
      !validLimit(i.slots, 100) ||
      !Number.isSafeInteger(i.expires) ||
      !Number.isSafeInteger(i.issued)
    )
      continue;
    statements.push(
      db
        .prepare(
          "INSERT OR IGNORE INTO beta_invites (id,digest,label,slots,issued,expires) VALUES (?,?,?,?,?,?)",
        )
        .bind(i.id, i.digest, i.label, i.slots, i.issued, i.expires),
    );
  }
  if (statements.length) await db.batch(statements);
}

// Extra batches are independent of the original, write-only Site secret.
// Only deployment configuration can supply rows. No visitor data is used.
let imported = false;
export async function loadInviteBatch() {
  const config = (env as unknown as { ZHIJI_INVITE_BATCH?: string })
    .ZHIJI_INVITE_BATCH;
  if (imported || !config || !env.DB) return;
  await insertBatch(env.DB, config);
  imported = true;
}

export async function seedInvites(db: D1Database, match?: string) {
  const config = (env as unknown as { ZHIJI_INITIAL?: string }).ZHIJI_INITIAL;
  await insertBatch(db, config, match);
  await loadInviteBatch();
}
