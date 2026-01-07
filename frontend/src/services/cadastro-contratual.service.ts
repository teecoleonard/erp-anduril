import api from './api';
import {
  CadastroContratual,
  CreateCadastroContratualDto,
  UpdateCadastroContratualDto,
} from '../types';

export const cadastroContratualService = {
  findAll: async (): Promise<CadastroContratual[]> => {
    const response = await api.get<CadastroContratual[]>('/cadastro-contratual');
    return response.data;
  },

  findOne: async (id: number): Promise<CadastroContratual> => {
    const response = await api.get<CadastroContratual>(`/cadastro-contratual/${id}`);
    return response.data;
  },

  create: async (data: CreateCadastroContratualDto): Promise<CadastroContratual> => {
    const response = await api.post<CadastroContratual>('/cadastro-contratual', data);
    return response.data;
  },

  update: async (
    id: number,
    data: UpdateCadastroContratualDto,
  ): Promise<CadastroContratual> => {
    const response = await api.patch<CadastroContratual>(
      `/cadastro-contratual/${id}`,
      data,
    );
    return response.data;
  },

  remove: async (id: number): Promise<void> => {
    await api.delete(`/cadastro-contratual/${id}`);
  },
};

