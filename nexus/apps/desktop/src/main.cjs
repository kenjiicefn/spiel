// Nexus Desktop: lädt den eigenen Nexus-Server in einem Fenster und ergänzt,
// was der Browser nicht kann: globales Push-to-Talk, Tray, Bildschirm-Auswahl, Autostart.
const { app, BrowserWindow, Tray, Menu, ipcMain, shell, session, desktopCapturer, nativeImage, globalShortcut, Notification } = require("electron");
const path = require("node:path");
const fs = require("node:fs");

const CONFIG = () => path.join(app.getPath("userData"), "config.json");
const readConfig = () => { try { return JSON.parse(fs.readFileSync(CONFIG(), "utf8")); } catch { return {}; } };
const writeConfig = (c) => fs.writeFileSync(CONFIG(), JSON.stringify({ ...readConfig(), ...c }, null, 2));
const ICON = path.join(__dirname, "..", "build", "icon.png");
const { startLocal, stopLocal, logTail } = require("./local.cjs");
const RESOURCES = app.isPackaged ? process.resourcesPath : path.join(__dirname, "..");
let localRunning = false;

let win = null, tray = null, quitting = false;

if (!app.requestSingleInstanceLock()) app.quit();
app.on("second-instance", () => { if (win) { win.show(); win.focus(); } });

function normalizeUrl(u) {
  u = String(u || "").trim().replace(/\/+$/, "");
  if (!u) return null;
  if (!/^https?:\/\//.test(u)) u = "https://" + u;
  try { return new URL(u).origin; } catch { return null; }
}

function createWindow() {
  const cfg = readConfig();
  win = new BrowserWindow({
    width: cfg.bounds?.width ?? 1280, height: cfg.bounds?.height ?? 800, x: cfg.bounds?.x, y: cfg.bounds?.y,
    minWidth: 940, minHeight: 560, backgroundColor: "#1e1f22", title: "Nexus", icon: ICON, autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, "preload.cjs"), contextIsolation: true, sandbox: false, spellcheck: true },
  });
  if (cfg.mode === "local") launchLocal();
  else if (cfg.serverUrl) win.loadURL(cfg.serverUrl).catch(() => win.loadFile(path.join(__dirname, "setup.html"), { query: { view: "remote", error: "1", url: cfg.serverUrl } }));
  else win.loadFile(path.join(__dirname, "setup.html"));

  // Links zu fremden Seiten im normalen Browser öffnen
  win.webContents.setWindowOpenHandler(({ url }) => {
    const server = readConfig().serverUrl;
    if (server && url.startsWith(server + "/api/files/")) return { action: "allow" };
    shell.openExternal(url); return { action: "deny" };
  });
  win.webContents.on("will-navigate", (e, url) => {
    const server = readConfig().serverUrl;
    if (url.startsWith("file://") || (server && url.startsWith(server))) return;
    e.preventDefault(); shell.openExternal(url);
  });
  win.on("close", (e) => {
    writeConfig({ bounds: win.getBounds() });
    if (!quitting && readConfig().minimizeToTray !== false) { e.preventDefault(); win.hide(); }
  });
}

function createTray() {
  const img = nativeImage.createFromPath(ICON).resize({ width: 18, height: 18 });
  tray = new Tray(img);
  tray.setToolTip("Nexus");
  const menu = () => Menu.buildFromTemplate([
    { label: "Nexus öffnen", click: () => { win.show(); win.focus(); } },
    { type: "separator" },
    { label: "Beim Anmelden starten", type: "checkbox", checked: app.getLoginItemSettings().openAtLogin, click: (i) => app.setLoginItemSettings({ openAtLogin: i.checked, openAsHidden: true }) },
    { label: "Beim Schließen in den Tray", type: "checkbox", checked: readConfig().minimizeToTray !== false, click: (i) => writeConfig({ minimizeToTray: i.checked }) },
    { label: "Modus / Server wechseln …", click: () => { win.show(); win.loadFile(path.join(__dirname, "setup.html"), { query: readConfig().mode === "local" ? {} : { url: readConfig().serverUrl ?? "" } }); } },
    { label: "Lokale Daten öffnen", visible: readConfig().mode === "local", click: () => shell.openPath(path.join(app.getPath("userData"), "local")) },
    { label: "Neu laden", click: () => win.reload() },
    { type: "separator" },
    { label: "Beenden", click: () => { quitting = true; app.quit(); } },
  ]);
  tray.setContextMenu(menu());
  tray.on("click", () => { win.isVisible() && win.isFocused() ? win.hide() : (win.show(), win.focus()); });
  tray.on("right-click", () => tray.setContextMenu(menu()));
}

// ---- Bildschirm teilen: eigene Auswahl (Bildschirme und Fenster) ----
function setupScreenShare() {
  session.defaultSession.setDisplayMediaRequestHandler(async (request, callback) => {
    try {
      const sources = await desktopCapturer.getSources({ types: ["screen", "window"], thumbnailSize: { width: 320, height: 180 }, fetchWindowIcons: true });
      const picker = new BrowserWindow({
        parent: win, modal: true, width: 760, height: 520, resizable: false, title: "Bildschirm teilen", backgroundColor: "#2b2d31", autoHideMenuBar: true,
        webPreferences: { preload: path.join(__dirname, "picker-preload.cjs"), contextIsolation: true },
      });
      let done = false;
      const onChoose = (e, id, audio) => { if (e.sender === picker.webContents) finish(id, audio); };
      const finish = (id, audio) => {
        if (done) return; done = true;
        ipcMain.removeListener("picker:choose", onChoose);
        const src = sources.find((s) => s.id === id);
        // Ton nur unter Windows per Loopback möglich
        callback(src ? { video: src, ...(audio && process.platform === "win32" ? { audio: "loopback" } : {}) } : {});
        if (!picker.isDestroyed()) picker.close();
      };
      ipcMain.on("picker:choose", onChoose);
      picker.on("closed", () => finish(null));
      await picker.loadFile(path.join(__dirname, "picker.html"));
      picker.webContents.send("picker:sources", sources.map((s) => ({ id: s.id, name: s.name, thumb: s.thumbnail.toDataURL(), icon: s.appIcon?.toDataURL() ?? null, screen: s.id.startsWith("screen") })), process.platform === "win32");
    } catch (e) { console.error(e); callback({}); }
  }, { useSystemPicker: process.platform === "darwin" });

  // Mikrofon, Kamera, Benachrichtigungen für den eigenen Server erlauben
  session.defaultSession.setPermissionRequestHandler((wc, perm, cb) => {
    const server = readConfig().serverUrl;
    const ok = server && wc.getURL().startsWith(server) && ["media", "notifications", "clipboard-sanitized-write", "clipboard-read", "fullscreen", "display-capture"].includes(perm);
    cb(!!ok);
  });
}

// ---- Globales Push-to-Talk (auch wenn Nexus im Hintergrund ist) ----
let hook = null, pttCode = null, pttDown = false;
const CODE_TO_UIOHOOK = (code, K) => {
  if (!K || !code) return null;
  if (/^Key[A-Z]$/.test(code)) return K[code.slice(3)];
  if (/^Digit\d$/.test(code)) return K[code.slice(5)];
  if (/^F\d{1,2}$/.test(code)) return K[code];
  if (/^Numpad\d$/.test(code)) return K[code];
  const map = { Space: "Space", Backquote: "Backquote", Tab: "Tab", CapsLock: "CapsLock", ControlLeft: "Ctrl", ControlRight: "CtrlRight", ShiftLeft: "Shift", ShiftRight: "ShiftRight",
    AltLeft: "Alt", AltRight: "AltRight", MetaLeft: "Meta", MetaRight: "MetaRight", Insert: "Insert", Home: "Home", End: "End", PageUp: "PageUp", PageDown: "PageDown",
    ArrowUp: "ArrowUp", ArrowDown: "ArrowDown", ArrowLeft: "ArrowLeft", ArrowRight: "ArrowRight", Minus: "Minus", Equal: "Equal", BracketLeft: "BracketLeft", BracketRight: "BracketRight",
    Backslash: "Backslash", Semicolon: "Semicolon", Quote: "Quote", Comma: "Comma", Period: "Period", Slash: "Slash", Pause: "Pause", ScrollLock: "ScrollLock" };
  return map[code] ? K[map[code]] : null;
};
function setupPushToTalk() {
  let mod;
  try { mod = require("uiohook-napi"); } catch (e) { console.warn("uiohook-napi nicht verfügbar, PTT nur bei aktivem Fenster:", e.message); return; }
  hook = mod.uIOhook;
  const keyOf = () => CODE_TO_UIOHOOK(pttCode, mod.UiohookKey);
  hook.on("keydown", (e) => { const k = keyOf(); if (k != null && e.keycode === k && !pttDown) { pttDown = true; win?.webContents.send("ptt", true); } });
  hook.on("keyup", (e) => { const k = keyOf(); if (k != null && e.keycode === k && pttDown) { pttDown = false; win?.webContents.send("ptt", false); } });
  // Mausseitentasten (Maus 4/5) ebenfalls erlauben
  hook.on("mousedown", (e) => { if (pttCode === `Mouse${e.button}` && !pttDown) { pttDown = true; win?.webContents.send("ptt", true); } });
  hook.on("mouseup", (e) => { if (pttCode === `Mouse${e.button}` && pttDown) { pttDown = false; win?.webContents.send("ptt", false); } });
  try { hook.start(); } catch (e) { console.warn("PTT-Hook konnte nicht starten:", e.message); hook = null; }
}

// ---- IPC ----
ipcMain.on("config:get-server", (e) => { e.returnValue = readConfig().serverUrl ?? null; });
// ---- Lokaler Modus: Datenbank + Server + Sprachserver auf diesem PC ----
async function launchLocal() {
  win.loadFile(path.join(__dirname, "setup.html"), { query: { view: "starting" } });
  try {
    const url = localRunning ? readConfig().serverUrl : await startLocal({
      userData: app.getPath("userData"), resources: RESOURCES,
      onStatus: (s) => { if (win && !win.isDestroyed()) win.webContents.send("local:status", s); },
    });
    localRunning = true;
    writeConfig({ mode: "local", serverUrl: url });
    await win.loadURL(url);
    return { ok: true };
  } catch (e) {
    console.error(e);
    await stopLocal().catch(() => {});
    localRunning = false;
    const tail = logTail(app.getPath("userData"));
    const msg = "Nexus konnte lokal nicht starten: " + (e?.message ?? e) + (tail ? "\n\nLetzte Meldungen:\n" + tail : "");
    win.loadFile(path.join(__dirname, "setup.html"), { query: { error: msg } });
    return { ok: false, error: msg, log: path.join(app.getPath("userData"), "local", "nexus.log") };
  }
}
ipcMain.handle("config:use-local", () => launchLocal());
ipcMain.handle("config:set-server", async (_e, url) => {
  const origin = normalizeUrl(url);
  if (!origin) return { ok: false, error: "Ungültige Adresse" };
  try {
    const res = await fetch(origin + "/api/health", { signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error("HTTP " + res.status);
    const j = await res.json();
    if (!j.ok) throw new Error("Kein Nexus-Server");
  } catch (e) { return { ok: false, error: "Server nicht erreichbar: " + e.message }; }
  writeConfig({ mode: "remote", serverUrl: origin });
  if (localRunning) { await stopLocal().catch(() => {}); localRunning = false; }
  win.loadURL(origin);
  return { ok: true };
});
ipcMain.on("ptt:set-key", (_e, code) => { pttCode = code || null; pttDown = false; });
ipcMain.on("badge", (_e, n) => { if (process.platform !== "win32") app.setBadgeCount(n); win?.setOverlayIcon?.(null, ""); tray?.setToolTip(n ? `Nexus – ${n} ungelesen` : "Nexus"); });
ipcMain.on("app-icon", (_e, dataUrl) => {
  if (typeof dataUrl !== "string" || !dataUrl.startsWith("data:image/png;base64,") || dataUrl.length > 2_000_000) return;
  const img = nativeImage.createFromDataURL(dataUrl);
  if (img.isEmpty()) return;
  win?.setIcon(img);
  tray?.setImage(img.resize({ width: 18, height: 18 }));
});
ipcMain.on("flash", () => { if (win && !win.isFocused()) win.flashFrame(true); });
ipcMain.on("notify", (_e, { title, body }) => { if (Notification.isSupported()) { const n = new Notification({ title, body, icon: ICON }); n.on("click", () => { win.show(); win.focus(); }); n.show(); } });

app.whenReady().then(() => {
  if (process.platform === "win32") app.setAppUserModelId("app.nexus.desktop");
  createWindow();
  createTray();
  setupScreenShare();
  setupPushToTalk();
  win.on("focus", () => win.flashFrame(false));
});
let stopping = false;
for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => app.quit());
app.on("before-quit", (e) => {
  quitting = true; try { hook?.stop(); } catch {} globalShortcut.unregisterAll();
  // Datenbank sauber herunterfahren, bevor die App endet
  if (localRunning && !stopping) {
    e.preventDefault(); stopping = true;
    Promise.race([stopLocal(), new Promise((r) => setTimeout(r, 8000))]).finally(() => { localRunning = false; app.quit(); });
  }
});
app.on("activate", () => { if (win) win.show(); });
app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
