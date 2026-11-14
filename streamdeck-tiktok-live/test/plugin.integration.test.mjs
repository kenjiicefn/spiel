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
const own = [".mute", ".clips", ".record"];
const statActions = manifest.Actions.filter(a => !own.some(x => a.UUID.endsWith(x))); // Statistik-Tasten (Mikrofon-/Satz-Tasten werden separat getestet)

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

// ---- Mikrofon-Taste: ausserhalb von Windows zeigt sie "nur Windows" (das Stummschalten selbst nutzt Windows-APIs) ----
test("mic/clip/record keys on non-Windows show 'nur Windows' (no crash)", { skip: process.platform === "win32" }, async (t) => {
  const wss = new WebSocketServer({ port: 0 }); const port = wss.address().port; const faces = new Set();
  const done = new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("timeout " + JSON.stringify([...faces]))), 12000);
    wss.on("connection", (ws) => ws.on("message", (raw) => {
      const m = JSON.parse(String(raw));
      if (m.event === "registerPlugin") {
        ws.send(JSON.stringify({ event: "didReceiveGlobalSettings", payload: { settings: {} } }));
        ["mute", "clips", "record"].forEach((k, i) => ws.send(JSON.stringify({ event: "willAppear", action: "com.kilian.tiktok-live." + k, context: "k" + i, device: "dev", payload: { controller: "Keypad", coordinates: { column: i, row: 0 }, isInMultiAction: false, settings: {}, state: 0 } })));
      }
      if (m.event === "setImage") { const svg = decodeURIComponent(m.payload.image); if (svg.includes("nur Windows")) { faces.add(m.context); if (faces.size === 3) { clearTimeout(timer); resolve(); } } }
    }));
  });
  const info = { application: { font: "Arial", language: "de", platform: "mac", platformVersion: "14", version: "7.1.0" }, plugin: { uuid: manifest.UUID, version: manifest.Version }, devicePixelRatio: 2, colors: {}, devices: [{ id: "dev", name: "Test", size: { columns: 5, rows: 3 }, type: 0 }] };
  const child = spawn(process.execPath, [path.join(dir, "bin", "plugin.js"), "-port", String(port), "-pluginUUID", "PLUGIN", "-registerEvent", "registerPlugin", "-info", JSON.stringify(info)], { cwd: dir, stdio: "pipe" });
  t.after(() => { child.kill(); wss.close(); });
  await done;
});
