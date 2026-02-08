import { contextBridge, ipcRenderer } from 'electron';

/**
 * Preload script - expõe APIs seguras para o renderer process
 * Usa contextBridge para comunicação segura entre processos
 */

// Tipos para diálogos
export interface DialogOptions {
  defaultPath?: string;
  filters?: Array<{ name: string; extensions: string[] }>;
  properties?: string[];
}

export interface DialogResult {
  canceled: boolean;
  filePath?: string;
  filePaths?: string[];
}

export interface FileData {
  filePath: string;
  data: string;
}

export interface BackendStatus {
  status: string;
  message: string;
  progress?: number;
}

// Tipos para as APIs expostas
export interface ElectronAPI {
  platform: string;
  versions: {
    node: string;
    chrome: string;
    electron: string;
  };
  dialog: {
    showSaveDialog: (options: DialogOptions) => Promise<DialogResult>;
    showOpenDialog: (options: DialogOptions) => Promise<DialogResult>;
    showOpenDirectoryDialog: (options?: DialogOptions) => Promise<DialogResult>;
  };
  file: {
    save: (filePath: string, data: string) => Promise<{ success: boolean; filePath: string }>;
  };
  backend: {
    getStatus: () => void;
    onStatus: (callback: (status: BackendStatus) => void) => () => void;
  };
  openExternal: (url: string) => void;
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
    showSaveDialog: (options: DialogOptions) =>
      ipcRenderer.invoke('dialog:show-save-dialog', options),
    showOpenDialog: (options: DialogOptions) =>
      ipcRenderer.invoke('dialog:show-open-dialog', options),
    showOpenDirectoryDialog: (options?: DialogOptions) =>
      ipcRenderer.invoke('dialog:show-open-directory-dialog', options),
  },
  file: {
    save: (filePath: string, data: string) => ipcRenderer.invoke('file:save', { filePath, data }),
  },
  backend: {
    getStatus: (): void => {
      ipcRenderer.send('backend:getStatus');
    },
    onStatus: (callback: (status: BackendStatus) => void): (() => void) => {
      const handler = (_event: unknown, status: BackendStatus): void => {
        callback(status);
      };

      ipcRenderer.on('backend:status', handler);

      // Retorna função para remover listener
      return () => {
        ipcRenderer.removeListener('backend:status', handler);
      };
    },
  },
  openExternal: (url: string): void => {
    ipcRenderer.send('shell:openExternal', url);
  },
} as ElectronAPI);

// Também expõe como 'electron' para compatibilidade
contextBridge.exposeInMainWorld('electron', {
  platform: process.platform,
  versions: {
    node: process.versions.node,
    chrome: process.versions.chrome,
    electron: process.versions.electron,
  },
  dialog: {
    showSaveDialog: (options: DialogOptions) =>
      ipcRenderer.invoke('dialog:show-save-dialog', options),
    showOpenDialog: (options: DialogOptions) =>
      ipcRenderer.invoke('dialog:show-open-dialog', options),
    showOpenDirectoryDialog: (options?: DialogOptions) =>
      ipcRenderer.invoke('dialog:show-open-directory-dialog', options),
  },
  file: {
    save: (filePath: string, data: string) => ipcRenderer.invoke('file:save', { filePath, data }),
  },
  backend: {
    getStatus: (): void => {
      ipcRenderer.send('backend:getStatus');
    },
    onStatus: (callback: (status: BackendStatus) => void): (() => void) => {
      const handler = (_event: unknown, status: BackendStatus): void => {
        callback(status);
      };

      ipcRenderer.on('backend:status', handler);

      return () => {
        ipcRenderer.removeListener('backend:status', handler);
      };
    },
  },
  openExternal: (url: string): void => {
    ipcRenderer.send('shell:openExternal', url);
  },
} as ElectronAPI);

// Declaração de tipo global para TypeScript
declare global {
  interface Window {
    electronAPI: ElectronAPI;
    electron: ElectronAPI;
  }
}
