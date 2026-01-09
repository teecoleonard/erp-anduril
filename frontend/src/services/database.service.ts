import api from './api';

export interface DatabaseInfo {
  path: string;
  size: number;
  lastModified: string;
  backupsDir: string;
}

export interface BackupInfo {
  nome: string;
  caminho: string;
  dataModificacao: string;
  tamanho: number;
}

export interface ChangeLocationDto {
  newPath: string;
}

export const databaseService = {
  getInfo: async (): Promise<DatabaseInfo> => {
    const response = await api.get<DatabaseInfo>('/database/info');
    return response.data;
  },

  listBackups: async (): Promise<BackupInfo[]> => {
    const response = await api.get<BackupInfo[]>('/database/backups');
    return response.data;
  },

  createBackup: async (): Promise<{ message: string; path: string; size: number; createdAt: string }> => {
    const response = await api.post<{ message: string; path: string; size: number; createdAt: string }>('/database/backup');
    return response.data;
  },

  getBackupsDir: async (): Promise<{ path: string }> => {
    const response = await api.get<{ path: string }>('/database/backups-dir');
    return response.data;
  },

  changeLocation: async (newPath: string): Promise<{ message: string; newPath: string; note: string }> => {
    const response = await api.post<{ message: string; newPath: string; note: string }>(
      '/database/change-location',
      { newPath },
    );
    return response.data;
  },
};
