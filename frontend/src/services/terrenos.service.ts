import api from './api';
import { Terreno, CreateTerrenoDto, UpdateTerrenoDto } from '../types';

export const terrenosService = {
  findAll: async (): Promise<Terreno[]> => {
    const response = await api.get<Terreno[]>('/terrenos');
    return response.data;
  },

  findOne: async (id: number): Promise<Terreno> => {
    const response = await api.get<Terreno>(`/terrenos/${id}`);
    return response.data;
  },

  create: async (data: CreateTerrenoDto): Promise<Terreno> => {
    const response = await api.post<Terreno>('/terrenos', data);
    return response.data;
  },

  update: async (id: number, data: UpdateTerrenoDto): Promise<Terreno> => {
    const response = await api.patch<Terreno>(`/terrenos/${id}`, data);
    return response.data;
  },

  remove: async (id: number): Promise<void> => {
    await api.delete(`/terrenos/${id}`);
  },
};

