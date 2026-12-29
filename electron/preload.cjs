const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('novaPlayAPI', {
  isElectron: true,
  createGameShortcut: (gameId, gameTitle) =>
    ipcRenderer.invoke('novaplay:create-shortcut', { gameId, gameTitle }),
  removeGameShortcut: (gameId, gameTitle) =>
    ipcRenderer.invoke('novaplay:remove-shortcut', { gameId, gameTitle }),
});
