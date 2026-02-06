// Tipos para Electron API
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

declare global {
  interface Window {
    electronAPI: ElectronAPI | undefined;
    electron?: {
      openPath: (path: string) => Promise<void>;
      showOpenDialog: (options: {
        title: string;
        defaultPath?: string;
        properties: string[];
      }) => Promise<{ canceled: boolean; filePaths: string[] }>;
      openExternal: (url: string) => void;
    };
  }
}
