import { contextBridge, ipcRenderer } from 'electron';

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
  dialog: {
    showSaveDialog: (options: any) => Promise<{ canceled: boolean; filePath?: string }>;
    showOpenDialog: (options: any) => Promise<{ canceled: boolean; filePaths: string[] }>;
    showOpenDirectoryDialog: (options?: any) => Promise<{ canceled: boolean; filePaths: string[] }>;
  };
  file: {
    save: (filePath: string, data: string) => Promise<{ success: boolean; filePath: string }>;
  };
  backend: {
    getStatus: () => void;
    onStatus: (callback: (status: { status: string; message: string; progress?: number }) => void) => () => void;
  };
}

// Expõe APIs seguras para o renderer process
contextBridge.exposeInMainWorld('electronAPI', {
  platform: process.platform,
  versions: {
    node: process.versions.node,
    chrome: process.versions.chrome,
    electron: process.versions.electron,
  },
  dialog: {
    showSaveDialog: (options: any) => ipcRenderer.invoke('dialog:showSaveDialog', options),
    showOpenDialog: (options: any) => ipcRenderer.invoke('dialog:showOpenDialog', options),
    showOpenDirectoryDialog: (options?: any) => ipcRenderer.invoke('dialog:showOpenDirectoryDialog', options),
  },
  file: {
    save: (filePath: string, data: string) => ipcRenderer.invoke('file:save', { filePath, data }),
  },
  backend: {
    getStatus: () => {
      ipcRenderer.send('backend:getStatus');
    },
    onStatus: (callback: (status: { status: string; message: string; progress?: number }) => void) => {
      const handler = (_event: any, status: { status: string; message: string; progress?: number }) => {
        callback(status);
      };
      
      ipcRenderer.on('backend:status', handler);
      
      // Retorna função para remover listener
      return () => {
        ipcRenderer.removeListener('backend:status', handler);
      };
    },
  },
} as ElectronAPI);

// Declaração de tipo global para TypeScript
declare global {
  interface Window {
    electronAPI: ElectronAPI;
  }
}

