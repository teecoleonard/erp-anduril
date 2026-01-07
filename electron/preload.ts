import { contextBridge } from 'electron';

/**
 * Preload script - expõe APIs seguras para o renderer process
 * Usa contextBridge para comunicação segura entre processos
 */

// Tipos para as APIs expostas
export interface ElectronAPI {
  platform: string;
  versions: {
    node: string;
    chrome: string;
    electron: string;
  };
  // Adicione outras APIs conforme necessário
}

// Expõe APIs seguras para o renderer process
contextBridge.exposeInMainWorld('electronAPI', {
  platform: process.platform,
  versions: {
    node: process.versions.node,
    chrome: process.versions.chrome,
    electron: process.versions.electron,
  },
} as ElectronAPI);

// Declaração de tipo global para TypeScript
declare global {
  interface Window {
    electronAPI: ElectronAPI;
  }
}
