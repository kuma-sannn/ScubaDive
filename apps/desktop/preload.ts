import { contextBridge, ipcRenderer } from "electron";
contextBridge.exposeInMainWorld("dive", {
  send: (op: string, value?: unknown) => ipcRenderer.send("cmd", op, value),
  listen: (fn: Function) => ipcRenderer.on("event", (_, a, b) => fn(a, b)),
});
