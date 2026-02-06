import api from './api';
import { Contrato, CreateContratoDto, UpdateContratoDto } from '../types';

export interface ContratoStatistics {
  aVencer: number;
  vencidos: number;
  comReajustePendente: number;
}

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
    console.log(`\n📤 [FRONTEND] Aplicando reajuste no contrato ${id}`);
    console.log(`[FRONTEND] Dados enviados:`, data);
    try {
      const response = await api.post<Contrato>(`/contratos/${id}/reajustar`, data);
      console.log(`✅ [FRONTEND] Reajuste aplicado com sucesso!`);
      console.log(`[FRONTEND] Resposta:`, {
        id: response.data.id,
        numero_contrato: response.data.numero_contrato,
        saldo_devedor: response.data.saldo_devedor,
        indice_de_reajuste: response.data.indice_de_reajuste,
        data_do_ultimo_reajuste: response.data.data_do_ultimo_reajuste,
      });
      return response.data;
    } catch (error) {
      console.error(`❌ [FRONTEND] Erro ao aplicar reajuste:`, error);
      throw error;
    }
  },

  // ✨ NOVO: Aplicar ajuste manual para contratos especiais
  aplicarAjusteManual: async (id: number, data: { data_vencimento: string }): Promise<Contrato> => {
    console.log(`\n📤 [FRONTEND] Aplicando ajuste manual no contrato ${id}`);
    console.log(`[FRONTEND] Dados enviados:`, data);
    try {
      const response = await api.post<Contrato>(`/contratos/${id}/ajuste-manual`, data);
      console.log(`✅ [FRONTEND] Ajuste manual aplicado com sucesso!`);
      console.log(`[FRONTEND] Resposta:`, {
        id: response.data.id,
        numero_contrato: response.data.numero_contrato,
        data_vencimento: response.data.data_vencimento,
      });
      return response.data;
    } catch (error) {
      console.error(`❌ [FRONTEND] Erro ao aplicar ajuste manual:`, error);
      throw error;
    }
  },

  getEstatisticas: async (): Promise<ContratoStatistics> => {
    const response = await api.get<ContratoStatistics>('/contratos/dashboard/estatisticas');
    return response.data;
  },

  getReajustePendente: async (): Promise<Contrato[]> => {
    const response = await api.get<Contrato[]>('/contratos/dashboard/reajuste-pendente');
    return response.data;
  },
};

