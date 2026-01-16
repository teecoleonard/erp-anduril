import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { ConfigService } from '@nestjs/config';
import { BaseProcessadorRetorno } from './processadores/base-processador.interface';
import { SicoobProcessadorRetorno } from './processadores/sicoob-processador';
import { BoletoAtualizador } from './atualizadores/boleto-atualizador';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';

/**
 * Service para processamento de retornos CNAB
 * 
 * NOTA: Por enquanto, apenas o Sicoob está implementado.
 * A estrutura permite adicionar outros bancos no futuro.
 */
@Injectable()
export class RetornoService {
  private processadores: Map<string, BaseProcessadorRetorno>;

  constructor(
    private readonly databaseService: DatabaseService,
    private readonly configService: ConfigService,
    private readonly sicoobProcessador: SicoobProcessadorRetorno,
    private readonly boletoAtualizador: BoletoAtualizador,
  ) {
    // Registrar processadores disponíveis
    this.processadores = new Map();
    this.processadores.set('756', sicoobProcessador);

    // ============================================
    // ADICIONAR NOVOS BANCOS AQUI NO FUTURO
    // ============================================
    // Exemplo:
    // this.processadores.set('001', bancoDoBrasilProcessador);
    // this.processadores.set('237', bradescoProcessador);
  }

  /**
   * Processa arquivo de retorno CNAB
   * @param arquivoPath Caminho do arquivo de retorno
   * @returns Resultado do processamento
   */
  async processarRetorno(arquivoPath: string): Promise<{
    retornoId: number;
    numeroRetorno: string;
    quantidadeBoletos: number;
    boletosLiquidados: number;
    boletosRejeitados: number;
    atualizados: number;
    naoEncontrados: number;
    erros: number;
  }> {
    // Verificar se arquivo existe
    if (!fs.existsSync(arquivoPath)) {
      throw new NotFoundException(`Arquivo de retorno não encontrado: ${arquivoPath}`);
    }

    // Ler arquivo
    const conteudo = fs.readFileSync(arquivoPath, 'utf8');
    const linhas = conteudo.split(/\r?\n/).filter(linha => linha.trim().length > 0);

    if (linhas.length === 0) {
      throw new BadRequestException('Arquivo de retorno vazio');
    }

    // Detectar banco pela primeira linha
    const processador = this.detectarProcessador(linhas[0]);
    if (!processador) {
      throw new BadRequestException(
        'Não foi possível detectar o banco do arquivo de retorno. Bancos suportados: 756 (Sicoob)',
      );
    }

    // Processar arquivo
    const resultado = processador.processarArquivo(linhas);

    // Atualizar boletos
    const atualizacao = await this.boletoAtualizador.atualizarBoletos(resultado.detalhes);

    // Calcular quantidade de registros no arquivo (total de linhas processadas)
    // quantidade_registros representa o total de registros/linhas no arquivo CNAB,
    // não a quantidade de boletos (que são itens de cobrança)
    const quantidadeRegistros = linhas.length;

    // data_processamento deve ser a data em que o sistema processou o arquivo (hoje),
    // não a data que o banco gerou o arquivo de retorno (resultado.dataRetorno)
    const dataProcessamento = new Date().toISOString().split('T')[0];

    // Registrar retorno no banco
    const { retornoId, remessaId } = await this.registrarRetorno(
      processador.codigoBanco,
      resultado.numeroRetorno,
      dataProcessamento,
      arquivoPath,
      quantidadeRegistros,
      resultado.boletosLiquidados, // quantidade_aceitos = boletos liquidados
      resultado.boletosRejeitados, // quantidade_rejeitados = boletos rejeitados
    );

    // Atualizar status da remessa relacionada
    if (remessaId) {
      await this.atualizarStatusRemessa(remessaId, resultado.boletosRejeitados);
    }

    return {
      retornoId,
      numeroRetorno: resultado.numeroRetorno,
      quantidadeBoletos: resultado.quantidadeBoletos,
      boletosLiquidados: resultado.boletosLiquidados,
      boletosRejeitados: resultado.boletosRejeitados,
      atualizados: atualizacao.atualizados,
      naoEncontrados: atualizacao.naoEncontrados,
      erros: atualizacao.erros,
    };
  }

  /**
   * Detecta qual processador usar baseado no header do arquivo
   */
  private detectarProcessador(primeiraLinha: string): BaseProcessadorRetorno | null {
    for (const processador of this.processadores.values()) {
      if (processador.detectarBanco(primeiraLinha)) {
        return processador;
      }
    }
    return null;
  }

  /**
   * Registra retorno no banco de dados
   */
  private async registrarRetorno(
    codigoBanco: string,
    numeroRetorno: string,
    dataProcessamento: string,
    arquivoPath: string,
    quantidadeRegistros: number,
    quantidadeAceitos: number,
    quantidadeRejeitados: number,
  ): Promise<{ retornoId: number; remessaId: number | null }> {
    const db = this.databaseService.getDb();

    // Buscar remessa relacionada (opcional)
    // Tenta encontrar remessa pelo número de remessa/retorno no header do arquivo
    const remessa = db
      .prepare(
        "SELECT id FROM remessas_cnab WHERE numero_remessa LIKE ? ORDER BY id DESC LIMIT 1",
      )
      .get(`%${numeroRetorno.substring(0, 10)}%`) as { id: number } | undefined;

    const result = db
      .prepare(
        `INSERT INTO retornos_cnab (
          remessa_id, numero_retorno, data_processamento, quantidade_registros,
          quantidade_aceitos, quantidade_rejeitados, arquivo_processado
        ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        remessa?.id ?? null,
        numeroRetorno,
        dataProcessamento,
        quantidadeRegistros,
        quantidadeAceitos,
        quantidadeRejeitados,
        arquivoPath,
      );

    return {
      retornoId: result.lastInsertRowid as number,
      remessaId: remessa?.id ?? null,
    };
  }

  /**
   * Atualiza o status da remessa quando um retorno é processado
   * - Se houver rejeições, marca como 'erro'
   * - Se não houver rejeições, marca como 'processada'
   */
  private async atualizarStatusRemessa(
    remessaId: number,
    quantidadeRejeitados: number,
  ): Promise<void> {
    const db = this.databaseService.getDb();

    // Determinar novo status baseado no resultado do retorno
    const novoStatus = quantidadeRejeitados > 0 ? 'erro' : 'processada';

    db.prepare(
      `UPDATE remessas_cnab 
       SET status = ?, updated_at = CURRENT_TIMESTAMP 
       WHERE id = ?`,
    ).run(novoStatus, remessaId);
  }
}

