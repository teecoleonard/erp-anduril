import { contextBridge } from 'electron';

// Expor APIs seguras para o renderer process se necessário
contextBridge.exposeInMainWorld('electronAPI', {
  // APIs podem ser adicionadas aqui conforme necessário
  platform: process.platform,
});


