import api from './api';

export interface GerarRemessaDto {
  boleto_ids: number[];
  banco_codigo?: number;
  data_inicial?: string;
  data_final?: string;
  serie_titulos?: string;
  nome_arquivo?: string;
  extensao_arquivo?: 'txt' | 'REM';
}

export interface GerarRemessaResponse {
  remessaId: number;
  numeroRemessa: string;
  arquivoPath: string;
  quantidadeBoletos: number;
}

export interface ImportarRetornoDto {
  arquivo_path: string;
}

export interface ImportarRetornoResponse {
  retornoId: number;
  numeroRetorno: string;
  quantidadeBoletos: number;
  boletosLiquidados: number;
  boletosRejeitados: number;
  atualizados: number;
  naoEncontrados: number;
  erros: number;
}

export const cnabService = {
  /**
   * Gera arquivo de remessa CNAB 240
   */
  gerarRemessa: async (data: GerarRemessaDto): Promise<GerarRemessaResponse> => {
    const response = await api.post<GerarRemessaResponse>('/cnab/remessa/gerar', data);
    return response.data;
  },

  /**
   * Processa arquivo de retorno CNAB 240
   */
  importarRetorno: async (data: ImportarRetornoDto): Promise<ImportarRetornoResponse> => {
    const response = await api.post<ImportarRetornoResponse>('/cnab/retorno/importar', data);
    return response.data;
  },
};

