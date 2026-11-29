// Exposes a small, explicit API to the React UI. The UI never gets direct
// access to Node, PowerShell or the file system.
const { contextBridge, ipcRenderer } = require('electron');

const call = (channel) => (...args) => ipcRenderer.invoke(channel, ...args);

contextBridge.exposeInMainWorld('framefree', {
  systemInfo: call('system:info'),
  systemStats: call('system:stats'),
  ping: call('net:ping'),
  listTweaks: call('tweaks:list'),
  applyTweak: call('tweaks:apply'),
  revertTweak: call('tweaks:revert'),
  revertAll: call('tweaks:revertAll'),
  listActions: call('actions:list'),
  runAction: call('actions:run'),
  listGames: call('games:list'),
  addGame: call('games:add'),
  removeGame: call('games:remove'),
  launchGame: call('games:launch'),
  openData: call('app:openData'),
});
