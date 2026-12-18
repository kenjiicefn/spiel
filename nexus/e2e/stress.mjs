// Einfacher Lasttest: node e2e/stress.mjs [baseUrl] [parallel=50] [seconds=10]
// Registriert einen Wegwerf-Nutzer und feuert parallel GET-Anfragen auf typische Endpunkte.
const base = process.argv[2] || "http://localhost:3000";
const par = Number(process.argv[3] || 50);
const secs = Number(process.argv[4] || 10);
const name = "stress" + Math.random().toString(36).slice(2, 8);
const r = await fetch(base + "/api/auth/register", {
  method: "POST", headers: { "content-type": "application/json" },
  body: JSON.stringify({ email: name + "@example.com", username: name, displayName: name, password: "Stress-" + name + "!1" }),
});
const cookie = (r.headers.getSetCookie?.() || []).map((c) => c.split(";")[0]).join("; ");
if (!r.ok || !cookie) { console.error("Registrierung fehlgeschlagen", r.status, await r.text()); process.exit(1); }
const h = { cookie };
const me = await (await fetch(base + "/api/guilds", { headers: h })).json();
const gid = (me.guilds || me)[0]?.id;
const paths = ["/api/me", "/api/guilds", "/api/health", "/api/unread", gid && `/api/guilds/${gid}/tasks`, gid && `/api/guilds/${gid}/files`].filter(Boolean);
const lat = [], codes = {};
let stop = Date.now() + secs * 1000, n = 0;
async function worker(i) {
  while (Date.now() < stop) {
    const p = paths[(n++ + i) % paths.length];
    const t = performance.now();
    try { const x = await fetch(base + p, { headers: h }); await x.arrayBuffer(); codes[x.status] = (codes[x.status] || 0) + 1; }
    catch { codes.err = (codes.err || 0) + 1; }
    lat.push(performance.now() - t);
  }
}
await Promise.all(Array.from({ length: par }, (_, i) => worker(i)));
lat.sort((a, b) => a - b);
const q = (p) => lat[Math.min(lat.length - 1, Math.floor(lat.length * p))].toFixed(1);
console.log(`Anfragen ${lat.length} in ${secs}s = ${(lat.length / secs).toFixed(0)} req/s, parallel ${par}`);
console.log(`Latenz ms: p50 ${q(0.5)}  p95 ${q(0.95)}  p99 ${q(0.99)}  max ${lat[lat.length - 1].toFixed(1)}`);
console.log("Statuscodes:", codes, "(429 = Rate-Limit greift, erwartet bei >600/min/IP)");
