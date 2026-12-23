const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('klimaMail', {
  getConfig: () => ipcRenderer.invoke('mail:getConfig'),
  setConfig: cfg => ipcRenderer.invoke('mail:setConfig', cfg),
  send: msg => ipcRenderer.invoke('mail:send', msg)
});

contextBridge.exposeInMainWorld('klimaBackup', {
  getConfig: () => ipcRenderer.invoke('backup:getConfig'),
  save: f => ipcRenderer.invoke('backup:save', f),
  chooseDir: () => ipcRenderer.invoke('backup:chooseDir'),
  openDir: () => ipcRenderer.invoke('backup:openDir')
});

contextBridge.exposeInMainWorld('klimaPhotos', {
  getConfig: () => ipcRenderer.invoke('photos:getConfig'),
  save: f => ipcRenderer.invoke('photos:save', f),
  read: f => ipcRenderer.invoke('photos:read', f),
  remove: f => ipcRenderer.invoke('photos:remove', f),
  chooseDir: () => ipcRenderer.invoke('photos:chooseDir'),
  openDir: o => ipcRenderer.invoke('photos:openDir', o)
});

contextBridge.exposeInMainWorld('klimaCal', {
  call: req => ipcRenderer.invoke('gcal:call', req)
});

contextBridge.exposeInMainWorld('klimaMap', {
  geocode: req => ipcRenderer.invoke('map:geocode', req),
  openRoute: req => ipcRenderer.invoke('map:openRoute', req)
});

contextBridge.exposeInMainWorld('klimaShop', {
  update: opts => ipcRenderer.invoke('shop:update', opts),
  onProgress: cb => ipcRenderer.on('shop:progress', (e, m) => cb(m))
});

contextBridge.exposeInMainWorld('klimaTMS', {
  state: () => ipcRenderer.invoke('tms:state'),
  setAutostart: on => ipcRenderer.invoke('tms:setAutostart', on),
  planDone: d => ipcRenderer.invoke('tms:planDone', d),
  setKey: k => ipcRenderer.invoke('tms:setKey', k),
  ask: req => ipcRenderer.invoke('tms:ask', req),
  setReminders: l => ipcRenderer.invoke('tms:setReminders', l),
  saveBackup: o => ipcRenderer.invoke('tms:saveBackup', o),
  openBackups: () => ipcRenderer.invoke('tms:openBackups'),
  savePdf: o => ipcRenderer.invoke('tms:savePdf', o),
  onOpenPlan: cb => ipcRenderer.on('tms:openPlan', () => cb())
});
