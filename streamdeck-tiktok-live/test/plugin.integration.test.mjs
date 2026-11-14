// Startet das gebaute Plugin gegen einen simulierten Stream-Deck-Server und prueft, dass Tasten gezeichnet werden.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
const require = createRequire(import.meta.url);
const { WebSocketServer } = require("ws");
const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "com.kilian.tiktok-live.sdPlugin");
const manifest = JSON.parse((await import("node:fs")).readFileSync(path.join(dir, "manifest.json"), "utf8"));
const statActions = manifest.Actions.filter(a => !a.UUID.endsWith(".mute")); // Statistik-Tasten (Stumm-Taste wird separat getestet)

test("plugin registers, paints all keys, shows 'Name fehlt' without username", async (t) => {
  const wss = new WebSocketServer({ port: 0 });
  const port = wss.address().port;
  const images = new Map(); const gotRegister = { v: false };
  const done = new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("timeout; images=" + images.size)), 15000);
    wss.on("connection", (ws) => {
      ws.on("message", (raw) => {
        const m = JSON.parse(String(raw));
        if (m.event === "registerPlugin") {
          gotRegister.v = true;
          ws.send(JSON.stringify({ event: "didReceiveGlobalSettings", payload: { settings: {} } }));
          statActions.forEach((a, i) => ws.send(JSON.stringify({ event: "willAppear", action: a.UUID, context: "ctx" + i, device: "dev", payload: { controller: "Keypad", coordinates: { column: i, row: 0 }, isInMultiAction: false, settings: {}, state: 0 } })));
        }
        if (m.event === "setImage") { images.set(m.context, decodeURIComponent(m.payload.image)); if (images.size === statActions.length) { clearTimeout(timer); resolve(); } }
      });
    });
  });
  const info = { application: { font: "Arial", language: "de", platform: "mac", platformVersion: "14", version: "7.1.0" }, plugin: { uuid: manifest.UUID, version: manifest.Version }, devicePixelRatio: 2, colors: {}, devices: [{ id: "dev", name: "Test", size: { columns: 5, rows: 3 }, type: 0 }] };
  const child = spawn(process.execPath, [path.join(dir, "bin", "plugin.js"), "-port", String(port), "-pluginUUID", "PLUGIN", "-registerEvent", "registerPlugin", "-info", JSON.stringify(info)], { cwd: dir, stdio: "pipe" });
  let log = ""; child.stdout.on("data", d => log += d); child.stderr.on("data", d => log += d);
  t.after(() => { child.kill(); wss.close(); });
  try { await done; } catch (e) { throw new Error(e.message + "\n" + log); }
  assert.ok(gotRegister.v);
  for (const svg of images.values()) assert.ok(svg.includes("Name fehlt"), svg.slice(0, 200));
});

test("per-key accounts: keys with their own account are not 'Name fehlt'", async (t) => {
  const wss = new WebSocketServer({ port: 0 });
  const port = wss.address().port;
  const last = new Map();
  const accounts = ["konto_a", "konto_b", undefined]; // dritte Taste ohne Account und ohne Standard-Name
  const done = new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("timeout; got " + JSON.stringify([...last]))), 15000);
    wss.on("connection", (ws) => ws.on("message", (raw) => {
      const m = JSON.parse(String(raw));
      if (m.event === "registerPlugin") {
        ws.send(JSON.stringify({ event: "didReceiveGlobalSettings", payload: { settings: {} } }));
        accounts.forEach((acc, i) => ws.send(JSON.stringify({ event: "willAppear", action: "com.kilian.tiktok-live.viewers", context: "k" + i, device: "dev", payload: { controller: "Keypad", coordinates: { column: i, row: 0 }, isInMultiAction: false, settings: acc ? { account: acc } : {}, state: 0 } })));
      }
      if (m.event === "setImage") { last.set(m.context, decodeURIComponent(m.payload.image)); if (last.size === 3 && /@konto_a/.test(last.get("k0")) && /@konto_b/.test(last.get("k1"))) { clearTimeout(timer); resolve(); } }
    }));
  });
  const info = { application: { font: "Arial", language: "de", platform: "mac", platformVersion: "14", version: "7.1.0" }, plugin: { uuid: manifest.UUID, version: manifest.Version }, devicePixelRatio: 2, colors: {}, devices: [{ id: "dev", name: "Test", size: { columns: 5, rows: 3 }, type: 0 }] };
  const child = spawn(process.execPath, [path.join(dir, "bin", "plugin.js"), "-port", String(port), "-pluginUUID", "PLUGIN", "-registerEvent", "registerPlugin", "-info", JSON.stringify(info)], { cwd: dir, stdio: "pipe" });
  t.after(() => { child.kill(); wss.close(); });
  await done;
  assert.ok(!last.get("k0").includes("Name fehlt") && !last.get("k1").includes("Name fehlt"));
  assert.ok(last.get("k2").includes("Name fehlt"));
});

// ---- Stumm-Taste gegen eine simulierte Soundquelle ----
import http from "node:http";
async function runMuteScenario(t, { serverUp }) {
  let muted = false; const posts = [];
  const srv = http.createServer((req, res) => {
    if (req.method === "POST") { posts.push({ path: req.url, hdr: req.headers["x-soundquelle"] }); if (req.url === "/api/mute") muted = !muted; res.setHeader("content-type", "application/json"); return res.end(JSON.stringify({ ok: true })); }
    res.setHeader("content-type", "application/json");
    res.end(JSON.stringify({ cableFound: true, running: true, muted, pulsing: false, nextPulseSec: muted ? 1200 : null }));
  });
  await new Promise(r => srv.listen(0, "127.0.0.1", r));
  const sqPort = srv.address().port;
  const closedPort = await new Promise(r => { const s = http.createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => r(p)); }); });
  const usePort = serverUp ? sqPort : closedPort;

  const wss = new WebSocketServer({ port: 0 }); const port = wss.address().port;
  const muteUuid = "com.kilian.tiktok-live.mute"; const faces = []; let wsRef;
  const wait = (pred, ms = 12000) => new Promise((resolve, reject) => { const t0 = Date.now(); const iv = setInterval(() => { const hit = pred(); if (hit) { clearInterval(iv); resolve(hit); } else if (Date.now() - t0 > ms) { clearInterval(iv); reject(new Error("timeout; faces=" + JSON.stringify(faces.slice(-3)))); } }, 50); });
  wss.on("connection", (ws) => { wsRef = ws; ws.on("message", (raw) => {
    const m = JSON.parse(String(raw));
    if (m.event === "registerPlugin") {
      ws.send(JSON.stringify({ event: "didReceiveGlobalSettings", payload: { settings: { soundPort: usePort } } }));
      ws.send(JSON.stringify({ event: "willAppear", action: muteUuid, context: "m1", device: "dev", payload: { controller: "Keypad", coordinates: { column: 0, row: 0 }, isInMultiAction: false, settings: {}, state: 0 } }));
    }
    if (m.event === "setImage" && m.context === "m1") faces.push(decodeURIComponent(m.payload.image).replace(/<[^>]+>/g, "|").replace(/\|+/g, "|"));
  }); });
  const info = { application: { font: "Arial", language: "de", platform: "mac", platformVersion: "14", version: "7.1.0" }, plugin: { uuid: manifest.UUID, version: manifest.Version }, devicePixelRatio: 2, colors: {}, devices: [{ id: "dev", name: "Test", size: { columns: 5, rows: 3 }, type: 0 }] };
  const child = spawn(process.execPath, [path.join(dir, "bin", "plugin.js"), "-port", String(port), "-pluginUUID", "PLUGIN", "-registerEvent", "registerPlugin", "-info", JSON.stringify(info)], { cwd: dir, stdio: "pipe" });
  t.after(() => { child.kill(); wss.close(); srv.close(); });
  return { faces, posts, wait, press: () => wsRef.send(JSON.stringify({ event: "keyDown", action: muteUuid, context: "m1", device: "dev", payload: { settings: {}, coordinates: { column: 0, row: 0 }, state: 0, isInMultiAction: false } })), muted: () => muted };
}

test("mute key: shows TON AN, toggles via Soundquelle API, then shows STUMM with countdown", async (t) => {
  const c = await runMuteScenario(t, { serverUp: true });
  await c.wait(() => c.faces.some(f => f.includes("AN") && f.includes("TON")));
  c.press();
  await c.wait(() => c.faces.some(f => f.includes("STUMM") && f.includes("Puls in 20:00")));
  assert.equal(c.muted(), true);
  assert.deepEqual(c.posts.map(p => [p.path, p.hdr]), [["/api/mute", "1"]]);
});

test("mute key: Soundquelle not running -> 'nicht gestartet'", async (t) => {
  const c = await runMuteScenario(t, { serverUp: false });
  await c.wait(() => c.faces.some(f => f.includes("nicht gestartet")));
});
