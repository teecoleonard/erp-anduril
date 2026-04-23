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
  arquivo_path?: string;
  arquivo_conteudo?: string;
  arquivo_conteudo_base64?: string;
  arquivo_nome?: string;
}

export interface ImportarRetornoResponse {
  retornoId: number;
  numeroRetorno: string;
  quantidadeBoletos: number;
  boletosConfirmados: number;
  boletosLiquidados: number;
  boletosAposBaixa: number;
  boletosBaixados: number;
  boletosEmCarteira: number;
  boletosRejeitados: number;
  atualizados: number;
  naoEncontrados: number;
  erros: number;
}

export interface RemessaHistorico {
  id: number;
  numeroRemessa: string;
  dataGeracao: string;
  quantidadeBoletos: number;
  valorTotal: number;
  status: 'pendente' | 'enviada' | 'processada' | 'erro';
  arquivoGerado: string | null;
  observacoes: string | null;
  createdAt: string;
}

export interface RetornoHistorico {
  id: number;
  remessaId: number | null;
  numeroRetorno: string;
  dataProcessamento: string;
  quantidadeRegistros: number;
  quantidadeConfirmados: number;
  quantidadeAceitos: number;
  quantidadeAposBaixa: number;
  quantidadeBaixados: number;
  quantidadeEmCarteira: number;
  quantidadeRejeitados: number;
  quantidadeAtualizados: number;
  quantidadeNaoEncontrados: number;
  quantidadeErros: number;
  arquivoProcessado: string | null;
  observacoes: string | null;
  createdAt: string;
}

export interface DownloadHistoricoResponse {
  nomeArquivo: string;
  conteudo: string;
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
    if (data.arquivo_conteudo_base64) {
      const response = await api.post<ImportarRetornoResponse>('/cnab/retorno/importar', {
        arquivo_conteudo_base64: data.arquivo_conteudo_base64,
        arquivo_nome: data.arquivo_nome,
      });
      return response.data;
    }

    // Se houver conteúdo do arquivo, enviar para o backend processar
    if (data.arquivo_conteudo) {
      const response = await api.post<ImportarRetornoResponse>('/cnab/retorno/importar', {
        arquivo_conteudo: data.arquivo_conteudo,
        arquivo_nome: data.arquivo_nome,
      });
      return response.data;
    }
    
    // Caso contrário, usar arquivo_path (backwards compatibility)
    const response = await api.post<ImportarRetornoResponse>('/cnab/retorno/importar', data);
    return response.data;
  },

  /**
   * Lista remessas CNAB (histórico)
   */
  listarRemessas: async (limit: number = 10): Promise<RemessaHistorico[]> => {
    const response = await api.get<RemessaHistorico[]>('/cnab/remessas', {
      params: { limit },
    });
    return response.data;
  },

  /**
   * Lista retornos CNAB (histórico)
   */
  listarRetornos: async (limit: number = 100): Promise<RetornoHistorico[]> => {
    const response = await api.get<RetornoHistorico[]>('/cnab/retornos', {
      params: { limit },
    });
    return response.data;
  },

  /**
   * Download de remessa no histórico
   */
  downloadRemessaHistorico: async (id: number): Promise<DownloadHistoricoResponse> => {
    const response = await api.get<DownloadHistoricoResponse>(`/cnab/remessas/${id}/download`);
    return response.data;
  },

  /**
   * Download de retorno no histórico
   */
  downloadRetornoHistorico: async (id: number): Promise<DownloadHistoricoResponse> => {
    const response = await api.get<DownloadHistoricoResponse>(`/cnab/retornos/${id}/download`);
    return response.data;
  },
};

