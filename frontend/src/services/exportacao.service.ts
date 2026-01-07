import api from './api';

export const exportacaoService = {
  exportarClientes: async (): Promise<Blob> => {
    const response = await api.get('/exportacao/clientes', {
      responseType: 'blob',
    });
    return response.data;
  },

  exportarTerrenos: async (): Promise<Blob> => {
    const response = await api.get('/exportacao/terrenos', {
      responseType: 'blob',
    });
    return response.data;
  },

  exportarContratos: async (): Promise<Blob> => {
    const response = await api.get('/exportacao/contratos', {
      responseType: 'blob',
    });
    return response.data;
  },

  exportarBoletos: async (filters?: any): Promise<Blob> => {
    const response = await api.get('/exportacao/boletos', {
      params: filters,
      responseType: 'blob',
    });
    return response.data;
  },

  exportarRelatorioCompleto: async (): Promise<Blob> => {
    const response = await api.get('/exportacao/relatorio-completo', {
      responseType: 'blob',
    });
    return response.data;
  },

  downloadBlob: (blob: Blob, filename: string) => {
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
  },
};

