// Rauchtest für den lokalen Modus der fertig gebauten App (läuft in CI unter Windows).
// Aufruf (mit der gebauten App als Node):
//   ELECTRON_RUN_AS_NODE=1 release/win-unpacked/nexus.exe scripts/smoke-local.cjs release/win-unpacked/resources
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const resources = path.resolve(process.argv[2]);
const { startLocal, stopLocal } = require(path.join(resources, "app", "src", "local.cjs"));
const userData = fs.mkdtempSync(path.join(os.tmpdir(), "nexus smoke ä-"));

(async () => {
  const t = Date.now();
  const url = await startLocal({ userData, resources, onStatus: (s) => console.log("STATUS:", s) });
  console.log("bereit:", url, "nach", Date.now() - t, "ms");
  const health = await (await fetch(url + "/api/health")).json();
  if (!health.ok) throw new Error("health nicht ok");
  const web = await fetch(url + "/");
  if (!web.ok || !(await web.text()).includes("<html")) throw new Error("Web-App fehlt");
  const reg = await fetch(url + "/api/auth/register", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ username: "smoketest", password: "smoke-test-pw-123" }) });
  console.log("Registrierung:", reg.status);
  if (reg.status >= 500) throw new Error("Registrierung fehlgeschlagen: " + (await reg.text()));
  await stopLocal();
  console.log("RAUCHTEST OK");
  process.exit(0);
})().catch(async (e) => {
  console.error("RAUCHTEST FEHLGESCHLAGEN:", e);
  try { console.error(fs.readFileSync(path.join(userData, "local", "nexus.log"), "utf8").slice(-8000)); } catch {}
  await stopLocal().catch(() => {});
  process.exit(1);
});
