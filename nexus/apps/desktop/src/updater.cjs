// Automatische Updates: Die App prüft beim Start (und alle 4 Stunden), ob unter dem Release „nexus-latest“
// eine neuere Version liegt, lädt sie im Hintergrund und fragt dann, ob sie jetzt neu starten soll.
// Nur in der installierten Windows-Version aktiv (nicht in der Entwicklung, nicht unter Linux/Mac ohne Signatur).
const { app, dialog, Notification } = require("electron");

let autoUpdater = null;
let state = { phase: "idle", version: null, percent: 0, error: null };
let onChange = () => {};
let askShown = false;

const enabled = () => app.isPackaged && process.platform === "win32" && !process.env.NEXUS_NO_UPDATE;

function init({ getWindow, onState, icon }) {
  onChange = onState || onChange;
  if (!enabled()) return;
  try { ({ autoUpdater } = require("electron-updater")); } catch (e) { console.error("[update] electron-updater fehlt:", e.message); return; }
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true; // auch ohne Rückfrage wird beim nächsten Beenden installiert
  autoUpdater.allowPrerelease = true;      // das Release „nexus-latest“ ist als Testversion markiert
  autoUpdater.logger = { info: (m) => console.log("[update]", m), warn: (m) => console.warn("[update]", m), error: (m) => console.error("[update]", m), debug() {} };
  const set = (s) => { state = { ...state, ...s }; onChange(state); };
  autoUpdater.on("checking-for-update", () => set({ phase: "checking", error: null }));
  autoUpdater.on("update-not-available", () => set({ phase: "current" }));
  autoUpdater.on("update-available", (i) => set({ phase: "downloading", version: i.version, percent: 0 }));
  autoUpdater.on("download-progress", (p) => set({ phase: "downloading", percent: Math.round(p.percent || 0) }));
  autoUpdater.on("error", (e) => set({ phase: "error", error: String(e?.message || e).slice(0, 200) }));
  autoUpdater.on("update-downloaded", (i) => {
    set({ phase: "ready", version: i.version, percent: 100 });
    if (Notification.isSupported()) new Notification({ title: "Nexus-Update bereit", body: `Version ${i.version} ist heruntergeladen.`, icon }).show();
    if (askShown) return; askShown = true;
    const w = getWindow();
    dialog.showMessageBox(w && !w.isDestroyed() ? w : undefined, {
      type: "info", buttons: ["Jetzt neu starten", "Später"], defaultId: 0, cancelId: 1, title: "Nexus-Update",
      message: `Nexus ${i.version} ist bereit.`, detail: "Deine Daten bleiben erhalten. „Später“ installiert das Update automatisch, sobald du Nexus beendest.",
    }).then((r) => { askShown = false; if (r.response === 0) install(); });
  });
  setTimeout(check, 15000);
  setInterval(check, 4 * 3600 * 1000);
}

function check() { if (autoUpdater && state.phase !== "downloading" && state.phase !== "ready") autoUpdater.checkForUpdates().catch(() => {}); }
function install() { if (autoUpdater && state.phase === "ready") { app.removeAllListeners("window-all-closed"); autoUpdater.quitAndInstall(false, true); } }
const getState = () => ({ ...state, enabled: enabled(), current: app.getVersion() });

module.exports = { init, check, install, getState };
