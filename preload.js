'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  getSettings: () => ipcRenderer.invoke('settings:get'),
  setSettings: (patch) => ipcRenderer.invoke('settings:set', patch),
  listModels: (providerId) => ipcRenderer.invoke('models:list', providerId),
  chat: (reqId, payload) => ipcRenderer.invoke('chat:start', reqId, payload),
  abort: (reqId) => ipcRenderer.invoke('chat:abort', reqId),
  onChatEvent: (cb) => {
    const h = (_e, data) => cb(data);
    ipcRenderer.on('chat:event', h);
    return () => ipcRenderer.removeListener('chat:event', h);
  },
  onFocusInput: (cb) => ipcRenderer.on('app:focus-input', () => cb()),
  copy: (text) => ipcRenderer.invoke('clipboard:write', text),
  openExternal: (url) => ipcRenderer.invoke('open:external', url),
  saveFile: (name, content) => ipcRenderer.invoke('file:save', name, content),
  setOverlay: (o) => ipcRenderer.invoke('window:overlay', o)
});
