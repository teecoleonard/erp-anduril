import api from './api';
import { Boleto, FilterBoletoDto } from '../types';

export const boletosService = {
  findAll: async (filters?: FilterBoletoDto): Promise<Boleto[]> => {
    const response = await api.get<Boleto[]>('/boletos', { params: filters });
    return response.data;
  },

  findOne: async (id: number): Promise<Boleto> => {
    const response = await api.get<Boleto>(`/boletos/${id}`);
    return response.data;
  },

  findByContrato: async (contratoId: number): Promise<Boleto[]> => {
    const response = await api.get<Boleto[]>(`/boletos/contrato/${contratoId}`);
    return response.data;
  },

  update: async (id: number, data: Partial<Boleto>): Promise<Boleto> => {
    const response = await api.patch<Boleto>(`/boletos/${id}`, data);
    return response.data;
  },

  gerarCodigoBarras: async (id: number): Promise<Boleto> => {
    const response = await api.post<Boleto>(`/boletos/${id}/gerar-codigo-barras`);
    return response.data;
  },

  gerarBoletosManualmente: async (filtros: {
    contrato_id?: number;
    contrato_ids?: number[];
    parcelas?: number[];
    boletos_agrupados?: { [key: number]: number[] };
    mes?: number;
    ano?: number;
    data_vencimento_inicio?: string;
    data_vencimento_fim?: string;
  }): Promise<{ quantidadeGerados: number; boletosIds: number[] }> => {
    const response = await api.post<{ quantidadeGerados: number; boletosIds: number[] }>(
      '/boletos/gerar-manualmente',
      filtros,
    );
    return response.data;
  },

  remove: async (id: number): Promise<void> => {
    await api.delete(`/boletos/${id}`);
  },
};

