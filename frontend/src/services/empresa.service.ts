import api from './api';

export interface DadosEmpresa {
  id?: number;
  tipo_inscricao: '1' | '2'; // '1' = CPF, '2' = CNPJ
  numero_inscricao: string;
  codigo_transmissao?: string;
  nome_empresa: string;
  agencia?: string;
  digito_agencia?: string;
  conta_corrente?: string;
  digito_conta?: string;
  carteira?: string;
  created_at?: string;
  updated_at?: string;
}

export interface UpdateDadosEmpresaDto {
  tipo_inscricao?: '1' | '2';
  numero_inscricao?: string;
  codigo_transmissao?: string;
  nome_empresa?: string;
  agencia?: string;
  digito_agencia?: string;
  conta_corrente?: string;
  digito_conta?: string;
  carteira?: string;
}

export const empresaService = {
  getDadosEmpresa: async (): Promise<DadosEmpresa> => {
    const response = await api.get<DadosEmpresa>('/empresa');
    return response.data;
  },

  updateDadosEmpresa: async (data: UpdateDadosEmpresaDto): Promise<DadosEmpresa> => {
    const response = await api.put<DadosEmpresa>('/empresa', data);
    return response.data;
  },
};
