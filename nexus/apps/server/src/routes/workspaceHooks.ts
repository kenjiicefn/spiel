/** Ausgehende Webhooks der Datenbank: signiert (HMAC-SHA256), SSRF-geschützt, ohne Weiterleitungen, mit Zeitlimit. */
import dns from "node:dns";
import http from "node:http";
import https from "node:https";
import crypto from "node:crypto";
import { sql } from "../lib/db.js";
import { decrypt } from "../lib/crypto.js";
import { isPrivateAddress, validatePublicUrl } from "../lib/linkPreview.js";

const allowPrivate = () => process.env.WEBHOOK_ALLOW_PRIVATE === "1";

/** Wirft, wenn die URL nicht öffentlich erreichbar sein darf. */
export function checkWebhookUrl(raw: string): URL {
  if (allowPrivate()) { const u = new URL(raw); if (u.protocol !== "http:" && u.protocol !== "https:") throw new Error("Nur http und https"); return u; }
  return validatePublicUrl(raw);
}

const safeLookup: any = (hostname: string, opts: any, cb: any) => {
  dns.lookup(hostname, { ...(typeof opts === "object" ? opts : {}), all: true }, (err, addrs: any) => {
    if (err) return cb(err);
    const list = Array.isArray(addrs) ? addrs : [{ address: addrs, family: 4 }];
    const ok = allowPrivate() ? list : list.filter((a: any) => !isPrivateAddress(a.address));
    if (!ok.length) return cb(new Error("Interne Adresse"));
    if (opts?.all) cb(null, ok); else cb(null, ok[0].address, ok[0].family);
  });
};

export function sign(secret: string, body: string) {
  return "sha256=" + crypto.createHmac("sha256", secret).update(body).digest("hex");
}

export function postJson(rawUrl: string, body: string, headers: Record<string, string>, timeoutMs = 5000): Promise<{ status: number }> {
  return new Promise((resolve, reject) => {
    let u: URL;
    try { u = checkWebhookUrl(rawUrl); } catch (e: any) { return reject(e); }
    const mod = u.protocol === "https:" ? https : http;
    const req = mod.request(u, { method: "POST", lookup: safeLookup, timeout: timeoutMs, headers: { "content-type": "application/json", "content-length": Buffer.byteLength(body), "user-agent": "Nexus-Webhook/1", ...headers } }, (res) => {
      res.resume();
      res.on("end", () => resolve({ status: res.statusCode ?? 0 }));
    });
    req.on("timeout", () => req.destroy(new Error("Zeitüberschreitung")));
    req.on("error", reject);
    req.end(body);
  });
}

export async function deliver(hook: any, payload: unknown) {
  const body = JSON.stringify(payload);
  const ts = String(Math.floor(Date.now() / 1000));
  let secret = "";
  try { secret = decrypt(hook.secret); } catch { /* leer */ }
  let status = 0;
  for (let attempt = 0; attempt < 2 && !(status >= 200 && status < 300); attempt++) {
    try { status = (await postJson(hook.url, body, { "x-nexus-event": String((payload as any).event), "x-nexus-timestamp": ts, "x-nexus-signature": sign(secret, `${ts}.${body}`) })).status; }
    catch { status = 0; }
    if (!(status >= 200 && status < 300) && attempt === 0) await new Promise((r) => setTimeout(r, 800));
  }
  const ok = status >= 200 && status < 300;
  await sql`UPDATE db_hooks SET last_status = ${status}, last_at = now(), fail_count = ${ok ? 0 : sql`fail_count + 1`},
    active = ${ok ? hook.active : sql`(fail_count + 1) < 20`} WHERE id = ${hook.id}`.catch(() => {});
  return { ok, status };
}

export function fireRowEvent(table: any, rowId: string, action: "create" | "update" | "delete", data: unknown) {
  void (async () => {
    const hooks = await sql`SELECT * FROM db_hooks WHERE table_id = ${table.id} AND active`;
    for (const h of hooks) {
      if (!(h.events as string[]).includes(action)) continue;
      void deliver(h, { event: `row.${action}`, at: new Date().toISOString(), table: { id: table.id, name: table.name }, row: { id: rowId, data } });
    }
  })().catch(() => {});
}
