const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("m360", {
  send: (m) => ipcRenderer.send("tab", m),
  onTabs: (f) => ipcRenderer.on("tabs", (e, d) => f(d))
});
