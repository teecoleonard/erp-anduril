import api from './api';

export interface BackupResponse {
  success: boolean;
  message: string;
  filename?: string;
  data?: {
    nome: string;
    caminho: string;
    tamanho: number;
    timestamp: string;
  };
}

class BackupService {
  /**
   * Executa um backup manual
   */
  async realizarBackupManual(): Promise<BackupResponse> {
    try {
      const response = await api.post<BackupResponse>('/admin/backup/manual');
      return response.data;
    } catch (error: any) {
      if (error.response?.data?.message) {
        throw new Error(error.response.data.message);
      }
      throw error;
    }
  }
}

export default new BackupService();
