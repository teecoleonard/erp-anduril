import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { RemessaService } from './remessa/remessa.service';
import { RetornoService } from './retorno/retorno.service';
import { DatabaseService } from '../database/database.service';
import * as fs from 'fs';
import * as path from 'path';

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
   * Download de remessa no histórico (snapshot preferencial com fallback legado por arquivo)
   */
  async downloadRemessaHistorico(id: number): Promise<{ nomeArquivo: string; conteudo: string }> {
    const db = this.databaseService.getDb();
    const remessa = db
      .prepare(
        `SELECT
          id,
          numero_remessa,
          arquivo_gerado,
          conteudo_gerado
        FROM remessas_cnab
        WHERE id = ?`,
      )
      .get(id) as
      | {
          id: number;
          numero_remessa: string;
          arquivo_gerado: string | null;
          conteudo_gerado: string | null;
        }
      | undefined;

    if (!remessa) {
      throw new NotFoundException(`Remessa ${id} não encontrada`);
    }

    const nomeArquivo = this.obterNomeArquivoSugerido(
      remessa.arquivo_gerado,
      `REMESSA_${remessa.numero_remessa}.txt`,
    );

    if (remessa.conteudo_gerado !== null && remessa.conteudo_gerado !== undefined) {
      return {
        nomeArquivo,
        conteudo: remessa.conteudo_gerado,
      };
    }

    const conteudo = this.lerArquivoHistoricoComFallback(
      remessa.arquivo_gerado,
      'remessa',
      'conteudo_gerado',
      'arquivo_gerado',
      'ascii',
    );

    return { nomeArquivo, conteudo };
  }

  /**
   * Download de retorno no histórico (conteúdo original preferencial com fallback legado por arquivo)
   */
  async downloadRetornoHistorico(id: number): Promise<{ nomeArquivo: string; conteudo: string }> {
    const db = this.databaseService.getDb();
    const retorno = db
      .prepare(
        `SELECT
          id,
          numero_retorno,
          arquivo_processado,
          conteudo_original
        FROM retornos_cnab
        WHERE id = ?`,
      )
      .get(id) as
      | {
          id: number;
          numero_retorno: string;
          arquivo_processado: string | null;
          conteudo_original: string | null;
        }
      | undefined;

    if (!retorno) {
      throw new NotFoundException(`Retorno ${id} não encontrado`);
    }

    const nomeArquivo = this.obterNomeArquivoSugerido(
      retorno.arquivo_processado,
      `RETORNO_${retorno.numero_retorno}.txt`,
    );

    if (retorno.conteudo_original !== null && retorno.conteudo_original !== undefined) {
      return {
        nomeArquivo,
        conteudo: retorno.conteudo_original,
      };
    }

    const conteudo = this.lerArquivoHistoricoComFallback(
      retorno.arquivo_processado,
      'retorno',
      'conteudo_original',
      'arquivo_processado',
      'latin1',
    );

    return { nomeArquivo, conteudo };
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
          quantidade_confirmados,
          quantidade_aceitos,
          quantidade_apos_baixa,
          quantidade_baixados,
          quantidade_em_carteira,
          quantidade_rejeitados,
          quantidade_atualizados,
          quantidade_nao_encontrados,
          quantidade_erros,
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
      numeroRetorno: this.resolverNumeroRetornoExibicao(
        r.numero_retorno,
        r.arquivo_processado,
        r.id,
      ),
      dataProcessamento: r.data_processamento,
      quantidadeRegistros: r.quantidade_registros,
      quantidadeConfirmados: r.quantidade_confirmados ?? 0,
      quantidadeAceitos: r.quantidade_aceitos ?? 0,
      quantidadeAposBaixa: r.quantidade_apos_baixa ?? 0,
      quantidadeBaixados: r.quantidade_baixados ?? 0,
      quantidadeEmCarteira: r.quantidade_em_carteira ?? 0,
      quantidadeRejeitados: r.quantidade_rejeitados ?? 0,
      quantidadeAtualizados: r.quantidade_atualizados ?? 0,
      quantidadeNaoEncontrados: r.quantidade_nao_encontrados ?? 0,
      quantidadeErros: r.quantidade_erros ?? 0,
      arquivoProcessado: r.arquivo_processado,
      observacoes: r.observacoes,
      createdAt: r.created_at,
    }));
  }

  private resolverNumeroRetornoExibicao(
    numeroRetorno: string | null | undefined,
    arquivoProcessado: string | null | undefined,
    id: number,
  ): string {
    const numeroNormalizado = (numeroRetorno || '').trim();
    if (numeroNormalizado && !/^0+$/.test(numeroNormalizado)) {
      return numeroNormalizado;
    }

    if (arquivoProcessado) {
      const nomeArquivo = path.basename(arquivoProcessado);
      const matchSequencial = nomeArquivo.match(/_(\d+)(?:\s*\(\d+\))?\.[^.]+$/i);
      if (matchSequencial?.[1]) {
        return matchSequencial[1].padStart(8, '0');
      }
    }

    return String(id).padStart(8, '0');
  }

  private obterNomeArquivoSugerido(caminhoHistorico: string | null, fallback: string): string {
    if (!caminhoHistorico) {
      return fallback;
    }

    const nomeArquivo = path.basename(caminhoHistorico);
    return nomeArquivo && nomeArquivo.trim().length > 0 ? nomeArquivo : fallback;
  }

  private lerArquivoHistoricoComFallback(
    caminhoArquivo: string | null,
    tipo: 'remessa' | 'retorno',
    campoPrincipal: string,
    campoLegado: string,
    encoding: BufferEncoding,
  ): string {
    if (!caminhoArquivo) {
      throw new NotFoundException(
        `Conteúdo de ${tipo} indisponível: histórico legado sem ${campoPrincipal} e sem ${campoLegado}.`,
      );
    }

    if (!fs.existsSync(caminhoArquivo)) {
      throw new NotFoundException(
        `Conteúdo de ${tipo} indisponível: arquivo legado não encontrado em disco (${caminhoArquivo}).`,
      );
    }

    try {
      return fs.readFileSync(caminhoArquivo, encoding);
    } catch (error) {
      const mensagemErro = error instanceof Error ? error.message : String(error);
      throw new BadRequestException(
        `Conteúdo de ${tipo} indisponível: falha ao ler arquivo legado (${mensagemErro}).`,
      );
    }
  }
}

