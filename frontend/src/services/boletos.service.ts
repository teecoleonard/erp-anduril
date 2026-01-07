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
};

