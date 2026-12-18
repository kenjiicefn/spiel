// Brücke für das Einstellungsfenster der Desktop-App (nur diese Funktionen, keine Node-APIs im Fenster).
const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("nexusLocal", {
  state: () => ipcRenderer.invoke("local:state"),
  setLan: (on) => ipcRenderer.invoke("local:set-lan", !!on),
  setAutostart: (on) => ipcRenderer.invoke("local:set-autostart", !!on),
  setTray: (on) => ipcRenderer.invoke("local:set-tray", !!on),
  openBrowser: () => ipcRenderer.invoke("local:open-browser"),
  copy: (t) => ipcRenderer.invoke("local:copy", t),
  onState: (cb) => ipcRenderer.on("local:state", (_e, s) => cb(s)),
  onStatus: (cb) => ipcRenderer.on("local:status", (_e, s) => cb(s)),
});
