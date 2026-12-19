const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("picker", {
  onSources: (cb) => ipcRenderer.on("picker:sources", (_e, s, audio) => cb(s, audio)),
  choose: (id, audio) => ipcRenderer.send("picker:choose", id, audio),
});
