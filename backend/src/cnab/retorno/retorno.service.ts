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
  async processarRetornoConteudo(conteudo: string, nomeArquivo: string = 'retorno.txt'): Promise<{
    retornoId: number;
    numeroRetorno: string;
    quantidadeBoletos: number;
    boletosLiquidados: number;
    boletosRejeitados: number;
    atualizados: number;
    naoEncontrados: number;
    erros: number;
  }> {
    console.log('[RETORNO CONTEUDO] Iniciando processamento de arquivo:', nomeArquivo);
    console.log('[RETORNO CONTEUDO] Tamanho do conteúdo:', conteudo.length, 'caracteres');
    
    const db = this.databaseService.getDb();
    
    // Iniciar transação com lock exclusivo para evitar race conditions
    console.log('[RETORNO CONTEUDO] Iniciando transação...');
    db.exec('BEGIN IMMEDIATE TRANSACTION');
    
    try {
      const linhas = conteudo.split(/\r?\n/).filter(linha => linha.trim().length > 0);
      console.log('[RETORNO CONTEUDO] Total de linhas:', linhas.length);

      if (linhas.length === 0) {
        console.log('[RETORNO CONTEUDO] Erro: arquivo vazio');
        throw new BadRequestException('Arquivo de retorno vazio');
      }

      // Detectar banco pela primeira linha
      console.log('[RETORNO CONTEUDO] Detectando banco...');
      const processador = this.detectarProcessador(linhas[0]);
      if (!processador) {
        console.log('[RETORNO CONTEUDO] Erro: banco não detectado');
        throw new BadRequestException(
          'Não foi possível detectar o banco do arquivo de retorno. Bancos suportados: 756 (Sicoob)',
        );
      }

      // Processar arquivo
      console.log('[RETORNO CONTEUDO] Processando arquivo com', linhas.length, 'linhas');
      const resultado = processador.processarArquivo(linhas);
      console.log('[RETORNO CONTEUDO] Resultado do processamento:', {
        numeroRetorno: resultado.numeroRetorno,
        boletosLiquidados: resultado.boletosLiquidados,
        boletosRejeitados: resultado.boletosRejeitados,
        totalDetalhes: resultado.detalhes.length,
      });

      // Atualizar boletos - passar false para gerenciarTransacao já que a transação já foi iniciada
      console.log('[RETORNO CONTEUDO] Atualizando boletos...');
      const atualizacao = await this.boletoAtualizador.atualizarBoletos(resultado.detalhes, false);
      console.log('[RETORNO CONTEUDO] Resultado da atualização:', atualizacao);

      const quantidadeRegistros = linhas.length;
      const dataProcessamento = new Date().toISOString().split('T')[0];

      // Registrar retorno no banco
      const { retornoId, remessaId } = await this.registrarRetorno(
        processador.codigoBanco,
        resultado.numeroRetorno,
        dataProcessamento,
        nomeArquivo,
        quantidadeRegistros,
        resultado.boletosLiquidados,
        resultado.boletosRejeitados,
        resultado.headerRetorno,
      );

      // Commit da transação
      console.log('[RETORNO CONTEUDO] Realizando commit da transação...');
      db.exec('COMMIT TRANSACTION');
      console.log('[RETORNO CONTEUDO] Transação commitada com sucesso!');

      console.log('[RETORNO CONTEUDO] Processamento finalizado:', {
        retornoId,
        numeroRetorno: resultado.numeroRetorno,
      });

      return {
        retornoId,
        numeroRetorno: resultado.numeroRetorno,
        quantidadeBoletos: atualizacao.atualizados + atualizacao.naoEncontrados,
        boletosLiquidados: resultado.boletosLiquidados,
        boletosRejeitados: resultado.boletosRejeitados,
        atualizados: atualizacao.atualizados,
        naoEncontrados: atualizacao.naoEncontrados,
        erros: atualizacao.erros,
      };
    } catch (error) {
      // Rollback da transação em caso de erro
      console.log('[RETORNO CONTEUDO] ERRO durante processamento:', error);
      console.log('[RETORNO CONTEUDO] Realizando rollback da transação...');
      db.exec('ROLLBACK TRANSACTION');
      console.log('[RETORNO CONTEUDO] Transação revertida');
      throw error;
    }
  }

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
    const db = this.databaseService.getDb();
    
    // Iniciar transação com lock exclusivo para evitar race conditions
    db.exec('BEGIN IMMEDIATE TRANSACTION');
    
    try {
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

      // Registrar retorno no banco (com header para vinculação robusta)
      const { retornoId, remessaId } = await this.registrarRetorno(
        processador.codigoBanco,
        resultado.numeroRetorno,
        dataProcessamento,
        arquivoPath,
        quantidadeRegistros,
        resultado.boletosLiquidados, // quantidade_aceitos = boletos liquidados
        resultado.boletosRejeitados, // quantidade_rejeitados = boletos rejeitados
        resultado.headerRetorno, // NOVO: passar header para vincular remessa
      );

      // NOVO (FASE 4): Validar integridade - boletos do retorno estão na remessa original
      if (remessaId) {
        await this.validarIntegridadeRemessaRetorno(remessaId, resultado.detalhes);
      }

      // Atualizar status da remessa relacionada
      if (remessaId) {
        await this.atualizarStatusRemessa(remessaId, resultado.boletosRejeitados);
      }

      const resultado_final = {
        retornoId,
        numeroRetorno: resultado.numeroRetorno,
        quantidadeBoletos: resultado.quantidadeBoletos,
        boletosLiquidados: resultado.boletosLiquidados,
        boletosRejeitados: resultado.boletosRejeitados,
        atualizados: atualizacao.atualizados,
        naoEncontrados: atualizacao.naoEncontrados,
        erros: atualizacao.erros,
      };
      
      db.exec('COMMIT');
      return resultado_final;
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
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
   * Vincula retorno à remessa original usando busca em cascata
   * Estratégia 1: Busca exata pelo numero_remessa_original
   * Estratégia 2: Busca pelos dados da empresa (codigo_empresa, data)
   * Estratégia 3: Retorna NULL se não conseguir vincular (seguro, evita vinculação incorreta)
   */
  private vincularRemessa(
    db: ReturnType<typeof this.databaseService.getDb>,
    numeroRetorno: string,
    headerRetorno: any,
  ): number | null {
    // Estratégia 1: Buscar pelo número de remessa original (busca exata)
    // Se o retorno vier com número igual ao enviado, encontra na primeira
    let remessa = db
      .prepare("SELECT id FROM remessas_cnab WHERE numero_remessa_original = ?")
      .get(numeroRetorno) as { id: number } | undefined;
    
    if (remessa) {
      return remessa.id;
    }

    // Estratégia 2: Buscar por dados da empresa + data
    // Se header contém dados da empresa, usa para vincular
    // Retorna a remessa MAIS RECENTE daquele dia para aquela empresa
    if (headerRetorno?.numeroInscricao) {
      // CORREÇÃO: Usar data que vem no header do retorno, não data de hoje!
      // headerRetorno.dataGeracao vem em formato DDMMAAAA
      const dataRetorno = this.formatarDataDDMMAAAAParaYYYYMMDD(headerRetorno.dataGeracao);
      
      remessa = db
        .prepare(
          `SELECT id FROM remessas_cnab
          WHERE codigo_empresa = ?
            AND DATE(data_remessa) = DATE(?)
          ORDER BY created_at DESC
          LIMIT 1`
        )
        .get(
          headerRetorno.numeroInscricao,
          dataRetorno
        ) as { id: number } | undefined;
      
      if (remessa) {
        return remessa.id;
      }
    }

    // Estratégia 3: Não conseguiu vincular - retorna NULL (seguro!)
    // Melhor não vincular do que vincular à remessa errada
    return null;
  }

  /**
   * Converte data de formato DDMMAAAA (conforme CNAB) para YYYY-MM-DD (SQL)
   * @param dataDDMMAAAA String com formato DDMMAAAA (ex: "02022026")
   * @returns String com formato YYYY-MM-DD (ex: "2026-02-02") ou data atual se inválida
   */
  private formatarDataDDMMAAAAParaYYYYMMDD(dataDDMMAAAA: string): string {
    if (!dataDDMMAAAA || dataDDMMAAAA.length !== 8 || dataDDMMAAAA === '00000000') {
      // Fallback para data atual se data inválida
      return new Date().toISOString().split('T')[0];
    }

    const dia = dataDDMMAAAA.substring(0, 2);
    const mes = dataDDMMAAAA.substring(2, 4);
    const ano = dataDDMMAAAA.substring(4, 8);

    return `${ano}-${mes}-${dia}`;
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
    headerRetorno?: any,
  ): Promise<{ retornoId: number; remessaId: number | null }> {
    const db = this.databaseService.getDb();

    // Buscar remessa relacionada usando busca robusta em cascata
    const remessaId = this.vincularRemessa(db, numeroRetorno, headerRetorno);

    const result = db
      .prepare(
        `INSERT INTO retornos_cnab (
          remessa_id, numero_retorno, data_processamento, quantidade_registros,
          quantidade_aceitos, quantidade_rejeitados, arquivo_processado
        ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        remessaId,
        numeroRetorno,
        dataProcessamento,
        quantidadeRegistros,
        quantidadeAceitos,
        quantidadeRejeitados,
        arquivoPath,
      );

    return {
      retornoId: result.lastInsertRowid as number,
      remessaId: remessaId,
    };
  }

  /**
   * FASE 4: Valida integridade da remessa-retorno
   * Garante que boletos do retorno estão na remessa original
   * Lança erro se encontrar boleto que não estava na remessa
   */
  private async validarIntegridadeRemessaRetorno(
    remessaId: number,
    detalhes: any[],
  ): Promise<void> {
    const db = this.databaseService.getDb();

    // Obter boletos que DEVERIAM estar nesta remessa
    const boletosRemessa = db
      .prepare(
        `SELECT boleto_id FROM remessa_boletos WHERE remessa_id = ?`
      )
      .all(remessaId) as Array<{ boleto_id: number }>;

    const boletosRemessaSet = new Set(boletosRemessa.map(r => r.boleto_id));

    // Verificar se cada boleto do retorno estava na remessa original
    for (const detalhe of detalhes) {
      // Normalizar nosso número para comparação
      const nossoNumeroNorm = this.normalizarNossoNumero(detalhe.nossoNumero);

      // Buscar boleto pelo nosso número normalizado
      const boleto = db
        .prepare(
          `SELECT id FROM boletos 
           WHERE REPLACE(REPLACE(nosso_numero, '-', ''), ' ', '') = ?`
        )
        .get(nossoNumeroNorm) as { id: number } | undefined;

      if (!boleto) {
        // Boleto não encontrado no banco
        throw new BadRequestException(
          `Boleto com nosso número ${detalhe.nossoNumero} não encontrado no sistema. ` +
          `Retorno pode estar corrompido ou ser de outro banco.`
        );
      }

      // Verificar se boleto estava nesta remessa original
      if (!boletosRemessaSet.has(boleto.id)) {
        throw new BadRequestException(
          `ERRO CRÍTICO: Boleto ${boleto.id} (nosso número ${detalhe.nossoNumero}) ` +
          `não estava na remessa ${remessaId}. ` +
          `Retorno pode estar associado à remessa ERRADA! ` +
          `Processamento interrompido para evitar atualizar boleto errado.`
        );
      }
    }

    // Se chegou aqui, todos os boletos do retorno estavam na remessa original
    // Validação passou com sucesso
  }

  /**
   * Normaliza nosso número removendo caracteres especiais
   * Formato esperado: 8 dígitos
   */
  private normalizarNossoNumero(nossoNumero: string): string {
    return nossoNumero.replace(/\D/g, '').padStart(8, '0');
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

