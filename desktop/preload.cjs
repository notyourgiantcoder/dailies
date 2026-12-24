// The only doorway between the Blimp pages and the desktop. Pages see `window.dailiesDesktop`.
const { contextBridge, ipcRenderer } = require("electron");

/** Subscribes, and returns a function that unsubscribes. */
function listen(channel, callback) {
  const listener = (_event, value) => callback(value);
  ipcRenderer.on(channel, listener);
  return () => ipcRenderer.removeListener(channel, listener);
}

contextBridge.exposeInMainWorld("dailiesDesktop", {
  platform: process.platform,
  listSources: () => ipcRenderer.invoke("desktop:sources"),
  prepare: (choice) => ipcRenderer.invoke("desktop:prepare", choice),
  pickArea: () => ipcRenderer.invoke("desktop:pick-area"),
  finishArea: (crop) => ipcRenderer.send("desktop:area-done", crop),
  capture: (choice) => ipcRenderer.invoke("desktop:capture", choice),
  cursor: () => ipcRenderer.invoke("desktop:cursor"),
  setCamera: (deviceId) => ipcRenderer.send("desktop:camera", deviceId),
  setCameraSize: (size) => ipcRenderer.send("desktop:camera-size", size),
  sendState: (state) => ipcRenderer.send("desktop:state", state),
  onState: (callback) => listen("desktop:state", callback),
  sendCommand: (command) => ipcRenderer.send("desktop:command", command),
  onCommand: (callback) => listen("desktop:command", callback),
  setInteractive: (interactive) => ipcRenderer.send("desktop:interactive", interactive),
  copyText: (text) => ipcRenderer.send("desktop:copy", text),
  showShared: (recordingId) => ipcRenderer.send("desktop:shared", recordingId),
  open: (pathname) => ipcRenderer.send("desktop:open", pathname),
  openInBrowser: (url) => ipcRenderer.send("desktop:browser", url),
  hide: () => ipcRenderer.send("desktop:hide"),
  quit: () => ipcRenderer.send("desktop:quit"),
});
