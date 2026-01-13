import api from './api';

export const configService = {
  getExportacaoPasta: async (): Promise<string | null> => {
    const response = await api.get('/config/exportacao-pasta');
    return response.data.pasta || null;
  },

  setExportacaoPasta: async (pasta: string): Promise<void> => {
    await api.post('/config/exportacao-pasta', { pasta });
  },
};
