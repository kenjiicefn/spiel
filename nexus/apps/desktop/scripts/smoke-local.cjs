// Rauchtest für den lokalen Modus der fertig gebauten App (läuft in CI unter Windows).
// Aufruf (mit der gebauten App als Node):
//   ELECTRON_RUN_AS_NODE=1 release/win-unpacked/nexus.exe scripts/smoke-local.cjs release/win-unpacked/resources
// Prüft: fester Port 3717, Web-App, Registrierung, „läuft schon ein Nexus?“-Erkennung,
// WLAN-Modus (HTTPS auf 3718 mit selbst erzeugtem Zertifikat, LiveKit über /livekit, passende LiveKit-URL je Zugriffsweg).
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const https = require("node:https");

const resources = path.resolve(process.argv[2]);
const { startLocal, stopLocal, setLan, getInfo, probeNexus, PORT, HTTPS_PORT } = require(path.join(resources, "app", "src", "local.cjs"));
const userData = fs.mkdtempSync(path.join(os.tmpdir(), "nexus smoke ä-"));

/** HTTPS-Anfrage, die das selbst signierte Zertifikat akzeptiert (wie „Trotzdem öffnen“ im Browser). */
function req(method, url, { body, headers = {} } = {}) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const r = https.request({ method, host: u.hostname, port: u.port, path: u.pathname + u.search, rejectUnauthorized: false, headers: { ...(body ? { "content-type": "application/json" } : {}), ...headers } }, (res) => {
      const cert = res.socket?.getPeerCertificate?.();
      let d = ""; res.on("data", (c) => (d += c)); res.on("end", () => resolve({ status: res.statusCode, text: d, headers: res.headers, cert }));
    });
    r.on("error", reject);
    if (body) r.write(JSON.stringify(body));
    r.end();
  });
}

(async () => {
  const t = Date.now();
  const url = await startLocal({ userData, resources, onStatus: (s) => console.log("STATUS:", s) });
  console.log("bereit:", url, "nach", Date.now() - t, "ms");
  if (!url.startsWith("http://localhost:")) throw new Error("Adresse muss localhost sein (nicht 127.0.0.1): " + url);
  if (!url.endsWith(":" + PORT)) throw new Error("Nicht auf dem festen Port " + PORT);
  const health = await (await fetch(url + "/api/health")).json();
  if (!health.ok) throw new Error("health nicht ok");
  const web = await fetch(`http://localhost:${PORT}/`).catch(() => fetch(url + "/"));
  if (!web.ok || !(await web.text()).includes("<html")) throw new Error("Web-App fehlt");
  if (!(await probeNexus(PORT))) throw new Error("Laufender Nexus wird nicht erkannt");
  const reg = await fetch(url + "/api/auth/register", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ username: "smoketest", password: "smoke-test-pw-123" }) });
  console.log("Registrierung:", reg.status);
  { const me = await fetch(url + "/api/me", { headers: { cookie: (reg.headers.get("set-cookie") || "").split(";")[0] } }); if (!me.ok) throw new Error("Anmeldung per localhost funktioniert nicht: " + me.status); }
  if (reg.status >= 500) throw new Error("Registrierung fehlgeschlagen: " + (await reg.text()));
  const cookie = (reg.headers.get("set-cookie") || "").split(";")[0];

  // --- WLAN-Modus
  console.log("WLAN-Modus wird eingeschaltet …");
  const inf = await setLan(true, (s) => console.log("STATUS:", s));
  console.log("WLAN:", JSON.stringify(inf.lan));
  if (inf.lan.error && !inf.lan.enabled) {
    // CI-Rechner ohne passendes Netz: trotzdem HTTPS lokal prüfen geht dann nicht – nur melden
    console.log("Hinweis: WLAN-Freigabe nicht möglich:", inf.lan.error);
  } else {
    const h = await req("GET", `https://127.0.0.1:${HTTPS_PORT}/api/health`);
    if (h.status !== 200 || !JSON.parse(h.text).ok) throw new Error("HTTPS-Health nicht ok: " + h.status);
    console.log("HTTPS-Health ok, Zertifikat für:", h.cert?.subjectaltname);
    if (!String(h.cert?.subjectaltname ?? "").includes(inf.lan.ip)) throw new Error("Zertifikat enthält die WLAN-Adresse nicht");
    const page = await req("GET", `https://127.0.0.1:${HTTPS_PORT}/`);
    if (!page.text.includes("<html")) throw new Error("Web-App über HTTPS fehlt");
    // Cookie von http://localhost gilt auch über HTTPS (gleiche Sitzungen, gleiche Datenbank)
    const me = await req("GET", `https://127.0.0.1:${HTTPS_PORT}/api/me`, { headers: { cookie } });
    if (cookie && me.status !== 200) throw new Error("Anmeldung über HTTPS nicht gültig: " + me.status);
    if (fs.existsSync(path.join(resources, "local", "livekit"))) {
      const lk = await req("GET", `https://127.0.0.1:${HTTPS_PORT}/livekit/`);
      console.log("LiveKit über /livekit:", lk.status, lk.text.slice(0, 20));
      if (lk.status !== 200) throw new Error("LiveKit-Proxy antwortet nicht");
      // LiveKit-Adresse je Zugriffsweg
      const g = await (await fetch(url + "/api/guilds", { method: "POST", headers: { "content-type": "application/json", cookie }, body: JSON.stringify({ name: "Rauchtest" }) })).json();
      const gs = await (await fetch(url + "/api/guilds", { headers: { cookie } })).json();
      const voice = (gs.find((x) => x.id === g.id) ?? gs[0]).channels.find((c) => c.type === "voice");
      const local = await (await fetch(url + `/api/channels/${voice.id}/voice-token`, { method: "POST", headers: { "content-type": "application/json", cookie }, body: "{}" })).json();
      const phone = JSON.parse((await req("POST", `https://127.0.0.1:${HTTPS_PORT}/api/channels/${voice.id}/voice-token`, { body: {}, headers: { cookie, host: `${inf.lan.ip}:${HTTPS_PORT}` } })).text);
      console.log("LiveKit-URL lokal:", local.url, "– Handy:", phone.url);
      if (phone.url !== `wss://${inf.lan.ip}:${HTTPS_PORT}/livekit`) throw new Error("Falsche LiveKit-URL fürs Handy: " + phone.url);
      if (!/^ws:\/\/127\.0\.0\.1:\d+$/.test(local.url)) throw new Error("Falsche LiveKit-URL lokal: " + local.url);
    }
    await setLan(false);
    if (getInfo().lan.enabled) throw new Error("WLAN-Freigabe lässt sich nicht ausschalten");
    const off = await req("GET", `https://127.0.0.1:${HTTPS_PORT}/api/health`).then(() => "an", () => "aus");
    if (off !== "aus") throw new Error("HTTPS läuft nach dem Ausschalten weiter");
    console.log("WLAN-Modus aus – HTTPS beendet");
  }
  await stopLocal();
  console.log("RAUCHTEST OK");
  process.exit(0);
})().catch(async (e) => {
  console.error("RAUCHTEST FEHLGESCHLAGEN:", e);
  try { console.error(fs.readFileSync(path.join(userData, "local", "nexus.log"), "utf8").slice(-8000)); } catch {}
  await stopLocal().catch(() => {});
  process.exit(1);
});
