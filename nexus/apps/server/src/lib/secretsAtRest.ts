/** Verschlüsselt Altbestände (Klartext) von TOTP-Secrets sowie Webhook-/Automations-Tokens. Idempotent, läuft beim Start. */
import { sql } from "./db.js";
import { seal, isSealed } from "./crypto.js";

export async function sealLegacySecrets(): Promise<number> {
  let n = 0;
  const jobs: [string, string, string][] = [["users", "totp_secret", "id"], ["webhooks", "token", "id"], ["automations", "token", "id"]];
  for (const [table, col, pk] of jobs) {
    const rows = await sql.unsafe(`SELECT ${pk} AS pk, ${col} AS v FROM ${table} WHERE ${col} IS NOT NULL AND ${col} NOT LIKE 'enc1:%'`);
    for (const r of rows) {
      if (isSealed(r.v)) continue;
      await sql.unsafe(`UPDATE ${table} SET ${col} = $1 WHERE ${pk} = $2 AND ${col} = $3`, [seal(r.v as string), r.pk as string, r.v as string]);
      n++;
    }
  }
  return n;
}
