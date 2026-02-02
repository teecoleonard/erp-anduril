import { Injectable } from '@nestjs/common';
import { RemessaService } from './remessa/remessa.service';
import { RetornoService } from './retorno/retorno.service';
import { DatabaseService } from '../database/database.service';

@Injectable()
export class CnabService {
  constructor(
    private readonly remessaService: RemessaService,
    private readonly retornoService: RetornoService,
    private readonly databaseService: DatabaseService,
  ) {}

  /**
   * Gera arquivo de remessa CNAB
   */
  async gerarRemessa(
    boletoIds: number[],
    codigoBanco?: string,
    dataInicial?: string,
    dataFinal?: string,
    serieTitulos?: string,
    nomeArquivo?: string,
    extensaoArquivo?: 'txt' | 'REM',
  ) {
    return await this.remessaService.gerarRemessa(
      boletoIds,
      codigoBanco,
      dataInicial,
      dataFinal,
      serieTitulos,
      nomeArquivo,
      extensaoArquivo,
    );
  }

  /**
   * Processa arquivo de retorno CNAB
   */
  async processarRetorno(arquivoPath: string) {
    return await this.retornoService.processarRetorno(arquivoPath);
  }

  /**
   * Processa conteúdo de retorno CNAB (quando enviado pelo frontend)
   */
  async processarRetornoConteudo(conteudo: string, nomeArquivo: string = 'retorno.txt') {
    return await this.retornoService.processarRetornoConteudo(conteudo, nomeArquivo);
  }

  /**
   * Lista remessas CNAB ordenadas por data de geração (mais recentes primeiro)
   */
  async listarRemessas(limit: number = 10) {
    const db = this.databaseService.getDb();
    const remessas = db
      .prepare(
        `SELECT 
          id,
          numero_remessa,
          data_geracao,
          quantidade_boletos,
          valor_total,
          status,
          arquivo_gerado,
          observacoes,
          created_at
        FROM remessas_cnab 
        ORDER BY data_geracao DESC, id DESC 
        LIMIT ?`
      )
      .all(limit) as any[];

    return remessas.map((r) => ({
      id: r.id,
      numeroRemessa: r.numero_remessa,
      dataGeracao: r.data_geracao,
      quantidadeBoletos: r.quantidade_boletos,
      valorTotal: r.valor_total,
      status: r.status,
      arquivoGerado: r.arquivo_gerado,
      observacoes: r.observacoes,
      createdAt: r.created_at,
    }));
  }

  /**
   * Lista retornos CNAB ordenados por data de processamento (mais recentes primeiro)
   */
  async listarRetornos(limit: number = 10) {
    const db = this.databaseService.getDb();
    const retornos = db
      .prepare(
        `SELECT 
          id,
          remessa_id,
          numero_retorno,
          data_processamento,
          quantidade_registros,
          quantidade_aceitos,
          quantidade_rejeitados,
          arquivo_processado,
          observacoes,
          created_at
        FROM retornos_cnab 
        ORDER BY data_processamento DESC, id DESC 
        LIMIT ?`
      )
      .all(limit) as any[];

    return retornos.map((r) => ({
      id: r.id,
      remessaId: r.remessa_id,
      numeroRetorno: r.numero_retorno,
      dataProcessamento: r.data_processamento,
      quantidadeRegistros: r.quantidade_registros,
      quantidadeAceitos: r.quantidade_aceitos,
      quantidadeRejeitados: r.quantidade_rejeitados,
      arquivoProcessado: r.arquivo_processado,
      observacoes: r.observacoes,
      createdAt: r.created_at,
    }));
  }
}

