import api from './api';
import { Contrato, CreateContratoDto, UpdateContratoDto } from '../types';

export const contratosService = {
  findAll: async (): Promise<Contrato[]> => {
    const response = await api.get<Contrato[]>('/contratos');
    return response.data;
  },

  findOne: async (id: number): Promise<Contrato> => {
    const response = await api.get<Contrato>(`/contratos/${id}`);
    return response.data;
  },

  create: async (data: CreateContratoDto): Promise<Contrato> => {
    const response = await api.post<Contrato>('/contratos', data);
    return response.data;
  },

  update: async (id: number, data: UpdateContratoDto): Promise<Contrato> => {
    const response = await api.patch<Contrato>(`/contratos/${id}`, data);
    return response.data;
  },

  remove: async (id: number): Promise<void> => {
    await api.delete(`/contratos/${id}`);
  },

  aplicarReajuste: async (id: number, data: { indice_de_reajuste: number; data_do_reajuste?: string }): Promise<Contrato> => {
    const response = await api.post<Contrato>(`/contratos/${id}/reajustar`, data);
    return response.data;
  },
};

