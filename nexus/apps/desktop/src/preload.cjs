const { contextBridge, ipcRenderer } = require("electron");
const serverUrl = ipcRenderer.sendSync("config:get-server");
contextBridge.exposeInMainWorld("nexusDesktop", {
  serverUrl,
  platform: process.platform,
  setServer: (url) => ipcRenderer.invoke("config:set-server", url),
  useLocal: () => ipcRenderer.invoke("config:use-local"),
  onStatus: (cb) => { ipcRenderer.on("local:status", (_e, s) => cb(s)); },
  setPushToTalkKey: (code) => ipcRenderer.send("ptt:set-key", code),
  onPushToTalk: (cb) => { ipcRenderer.on("ptt", (_e, down) => cb(down)); },
  setBadge: (n) => ipcRenderer.send("badge", n),
  flash: () => ipcRenderer.send("flash"),
  setAppIcon: (pngDataUrl) => ipcRenderer.send("app-icon", pngDataUrl),
  notify: (title, body) => ipcRenderer.send("notify", { title, body }),
  openSettings: () => ipcRenderer.send("local:open-settings"),
  pickFolder: () => ipcRenderer.invoke("backup:pick-folder"),
});
