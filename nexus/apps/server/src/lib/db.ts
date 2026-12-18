import postgres from "postgres";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { config } from "./config.js";

export const sql = postgres(config.databaseUrl, {
  max: 20,
  onnotice: () => {},
  connection: { jit: "off" }, // JIT kostet bei kleinen OLTP-Abfragen mehr als es bringt
  transform: { undefined: null },
});

export async function migrate() {
  const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), "../../migrations");
  await sql`CREATE TABLE IF NOT EXISTS _migrations (name text PRIMARY KEY, at timestamptz DEFAULT now())`;
  const done = new Set((await sql`SELECT name FROM _migrations`).map((r) => r.name as string));
  for (const f of fs.readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
    if (done.has(f)) continue;
    await sql.begin(async (tx) => {
      await tx.unsafe(fs.readFileSync(path.join(dir, f), "utf8"));
      await tx`INSERT INTO _migrations (name) VALUES (${f})`;
    });
    console.log(`migration applied: ${f}`);
  }
}
