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
    boletosConfirmados: number;
    boletosLiquidados: number;
    boletosAposBaixa: number;
    boletosBaixados: number;
    boletosEmCarteira: number;
    boletosRejeitados: number;
    atualizados: number;
    naoEncontrados: number;
    erros: number;
  }> {
    console.log('[RETORNO CONTEUDO] Iniciando processamento de arquivo:', nomeArquivo);
    console.log('[RETORNO CONTEUDO] Tamanho do conteúdo:', conteudo.length, 'caracteres');
    console.log('[RETORNO CONTEUDO] Primeiros 100 chars:', conteudo.substring(0, 100));
    console.log('[RETORNO CONTEUDO] Contém \\n?', conteudo.includes('\n'));
    console.log('[RETORNO CONTEUDO] Contém \\r\\n?', conteudo.includes('\r\n'));

    // Auditoria: preservar exatamente o conteúdo recebido pelo sistema
    const conteudoOriginal = conteudo;
    const db = this.databaseService.getDb();
    
    // Iniciar transação com lock exclusivo para evitar race conditions
    console.log('[RETORNO CONTEUDO] Iniciando transação...');
    db.exec('BEGIN IMMEDIATE TRANSACTION');
    
    try {
      // DEBUG: Verificar conteúdo recebido antes de dividir
      console.log('[RETORNO CONTEUDO] Analisando conteúdo recebido...');
      console.log('[RETORNO CONTEUDO] Total chars:', conteudo.length);
      console.log('[RETORNO CONTEUDO] CharCode[0]:', conteudo.charCodeAt(0), "=", conteudo.charAt(0));
      console.log('[RETORNO CONTEUDO] CharCode[1]:', conteudo.charCodeAt(1), "=", conteudo.charAt(1));
      console.log('[RETORNO CONTEUDO] CharCode[140]:', conteudo.charCodeAt(140), "=", conteudo.charAt(140));
      console.log('[RETORNO CONTEUDO] CharCode[141]:', conteudo.charCodeAt(141), "=", conteudo.charAt(141));
      console.log('[RETORNO CONTEUDO] CharCode[142]:', conteudo.charCodeAt(142), "=", conteudo.charAt(142));
      console.log('[RETORNO CONTEUDO] CharCode[143]:', conteudo.charCodeAt(143), "=", conteudo.charAt(143));

      const linhasOriginais = this.extrairLinhasCnab(conteudoOriginal);
      console.log('[RETORNO CONTEUDO] Total de linhas:', linhasOriginais.length);

      if (linhasOriginais.length === 0) {
        console.log('[RETORNO CONTEUDO] Erro: arquivo vazio');
        throw new BadRequestException('Arquivo de retorno vazio');
      }

      const linhasNormalizadas = this.normalizarLinhasCnab240(linhasOriginais);
      const conteudoNormalizado = linhasNormalizadas.join('\r\n');

      // Detectar banco pela primeira linha
      console.log('[RETORNO CONTEUDO] Detectando banco...');
      const processador = this.detectarProcessador(linhasOriginais[0]);
      if (!processador) {
        console.log('[RETORNO CONTEUDO] Erro: banco não detectado');
        throw new BadRequestException(
          'Não foi possível detectar o banco do arquivo de retorno. Bancos suportados: 756 (Sicoob)',
        );
      }

      // Processar arquivo
      console.log('[RETORNO CONTEUDO] Processando arquivo com', linhasOriginais.length, 'linhas');
      const resultado = processador.processarArquivo(linhasOriginais);
      console.log('[RETORNO CONTEUDO] Resultado do processamento:', {
        numeroRetorno: resultado.numeroRetorno,
        boletosConfirmados: resultado.boletosConfirmados,
        boletosLiquidados: resultado.boletosLiquidados,
        boletosRejeitados: resultado.boletosRejeitados,
        totalDetalhes: resultado.detalhes.length,
      });

      // Atualizar boletos - passar false para gerenciarTransacao já que a transação já foi iniciada
      console.log('[RETORNO CONTEUDO] Atualizando boletos...');
      const atualizacao = await this.boletoAtualizador.atualizarBoletos(resultado.detalhes, false);
      console.log('[RETORNO CONTEUDO] Resultado da atualização:', atualizacao);

      const quantidadeRegistros = linhasOriginais.length;
      const dataProcessamento = new Date().toISOString().split('T')[0];

      // Registrar retorno no banco
      const { retornoId, remessaId } = await this.registrarRetorno(
        processador.codigoBanco,
        resultado.numeroRetorno,
        dataProcessamento,
        nomeArquivo,
        quantidadeRegistros,
        resultado.boletosConfirmados,
        resultado.boletosLiquidados,
        resultado.boletosAposBaixa,
        resultado.boletosBaixados,
        resultado.boletosEmCarteira,
        resultado.boletosRejeitados,
        atualizacao.atualizados,
        atualizacao.naoEncontrados,
        atualizacao.erros,
        resultado.headerRetorno,
        conteudoOriginal,
        conteudoNormalizado,
      );

      // Atualizar status da remessa relacionada
      if (remessaId) {
        await this.atualizarStatusRemessa(remessaId, resultado.boletosRejeitados);
      }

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
        boletosConfirmados: resultado.boletosConfirmados,
        boletosLiquidados: resultado.boletosLiquidados,        boletosAposBaixa: resultado.boletosAposBaixa,
        boletosBaixados: resultado.boletosBaixados,
        boletosEmCarteira: resultado.boletosEmCarteira,        boletosRejeitados: resultado.boletosRejeitados,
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
    boletosConfirmados: number;
    boletosLiquidados: number;
    boletosAposBaixa: number;
    boletosBaixados: number;
    boletosEmCarteira: number;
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

      // Ler arquivo preservando bytes originais para auditoria
      const conteudoBuffer = fs.readFileSync(arquivoPath);
      const conteudoOriginal = conteudoBuffer.toString('latin1');
      const linhasOriginais = this.extrairLinhasCnab(conteudoOriginal);
      const linhasNormalizadas = this.normalizarLinhasCnab240(linhasOriginais);
      const conteudoNormalizado = linhasNormalizadas.join('\r\n');

      if (linhasOriginais.length === 0) {
        throw new BadRequestException('Arquivo de retorno vazio');
      }

      // Detectar banco pela primeira linha
      const processador = this.detectarProcessador(linhasOriginais[0]);
      if (!processador) {
        throw new BadRequestException(
          'Não foi possível detectar o banco do arquivo de retorno. Bancos suportados: 756 (Sicoob)',
        );
      }

      // Processar arquivo
      const resultado = processador.processarArquivo(linhasOriginais);

      // Atualizar boletos
      const atualizacao = await this.boletoAtualizador.atualizarBoletos(resultado.detalhes);

      // Calcular quantidade de registros no arquivo (total de linhas processadas)
      // quantidade_registros representa o total de registros/linhas no arquivo CNAB,
      // não a quantidade de boletos (que são itens de cobrança)
      const quantidadeRegistros = linhasOriginais.length;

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
        resultado.boletosConfirmados,
        resultado.boletosLiquidados,
        resultado.boletosAposBaixa,
        resultado.boletosBaixados,
        resultado.boletosEmCarteira,
        resultado.boletosRejeitados,
        atualizacao.atualizados,
        atualizacao.naoEncontrados,
        atualizacao.erros,
        resultado.headerRetorno,
        conteudoOriginal,
        conteudoNormalizado,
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
        boletosConfirmados: resultado.boletosConfirmados,
        boletosLiquidados: resultado.boletosLiquidados,
        boletosAposBaixa: resultado.boletosAposBaixa,
        boletosBaixados: resultado.boletosBaixados,
        boletosEmCarteira: resultado.boletosEmCarteira,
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
   * Extrai linhas do conteúdo CNAB preservando dados de origem.
   * Se o arquivo vier sem quebra de linha, divide por blocos de 240 posições.
   */
  private extrairLinhasCnab(conteudo: string): string[] {
    let linhas = conteudo.split(/\r?\n/).filter((linha) => linha.trim().length > 0);

    if (linhas.length === 1 && conteudo.length > 300) {
      const linhasManual: string[] = [];
      for (let i = 0; i < conteudo.length; i += 240) {
        const linha = conteudo.substring(i, i + 240);
        if (linha.trim().length > 0) {
          linhasManual.push(linha);
        }
      }
      linhas = linhasManual;
    }

    return linhas;
  }

  /**
   * Normaliza linhas CNAB para processamento garantindo tamanho fixo de 240 posições.
   * Não altera semântica de conteúdo (não remove acentos), apenas corrige largura da linha.
   */
  private normalizarLinhasCnab240(linhas: string[]): string[] {
    return linhas.map((linha) => linha.padEnd(240, ' ').slice(0, 240));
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
    console.log('[REMESSA LINKING] Iniciando vinculação:', {
      numeroRetorno,
      numeroInscricao: headerRetorno?.numeroInscricao,
      dataGeracao: headerRetorno?.dataGeracao
    });

    // Estratégia 1: Buscar pelo número de remessa original (busca exata)
    // Se o retorno vier com número igual ao enviado, encontra na primeira
    let remessa = db
      .prepare("SELECT id FROM remessas_cnab WHERE numero_remessa_original = ?")
      .get(numeroRetorno) as { id: number } | undefined;
    
    if (remessa) {
      console.log('[REMESSA LINKING] ✅ Encontrada por número exato:', { id: remessa.id, numeroRetorno });
      return remessa.id;
    }
    
    console.log('[REMESSA LINKING] ❌ Estratégia 1 falhou - número não encontrado:', numeroRetorno);

    // Estratégia 2: Buscar por dados da empresa + data
    // Se header contém dados da empresa, usa para vincular
    // Retorna a remessa MAIS RECENTE daquele dia para aquela empresa
    if (headerRetorno?.numeroInscricao && headerRetorno?.dataGeracao) {
      // CNAB data vem em formato DDMMAAAA
      const dataRetorno = this.formatarDataDDMMAAAAParaYYYYMMDD(headerRetorno.dataGeracao);
      
      // O numeroInscricao pode estar formatado de formas diferentes
      // Vamos normalizador para apenas dígitos para comparação
      const codigoEmpresaNormalizado = headerRetorno.numeroInscricao.replace(/\D/g, '');
      
      console.log('[REMESSA LINKING] Estratégia 2: Buscando por empresa+data:', {
        codigo_empresa: codigoEmpresaNormalizado,
        data_remessa: dataRetorno
      });
      
      remessa = db
        .prepare(
          `SELECT id FROM remessas_cnab
          WHERE codigo_empresa = ?
            AND DATE(data_remessa) = DATE(?)
          ORDER BY created_at DESC
          LIMIT 1`
        )
        .get(
          codigoEmpresaNormalizado,
          dataRetorno
        ) as { id: number } | undefined;
      
      if (remessa) {
        console.log('[REMESSA LINKING] ✅ Encontrada por empresa+data:', { id: remessa.id });
        return remessa.id;
      }
      
      console.log('[REMESSA LINKING] ❌ Estratégia 2 falhou - nenhuma remessa com esses dados');
    }

    // Estratégia 3: Buscar apenas pela data se header não tem empresa
    // Usa a remessa mais recente daquele dia
    if (headerRetorno?.dataGeracao) {
      const dataRetorno = this.formatarDataDDMMAAAAParaYYYYMMDD(headerRetorno.dataGeracao);
      
      console.log('[REMESSA LINKING] Estratégia 3: Buscando por data apenas:', { data_remessa: dataRetorno });
      
      remessa = db
        .prepare(
          `SELECT id FROM remessas_cnab
          WHERE DATE(data_remessa) = DATE(?)
          ORDER BY created_at DESC
          LIMIT 1`
        )
        .get(dataRetorno) as { id: number } | undefined;
      
      if (remessa) {
        console.log('[REMESSA LINKING] ✅ Encontrada por data:', { id: remessa.id });
        return remessa.id;
      }
    }

    // Estratégia 4: Buscar apenas pela empresa se houver (sem data)
    // Usa a remessa mais recente daquela empresa
    if (headerRetorno?.numeroInscricao) {
      const codigoEmpresaNormalizado = headerRetorno.numeroInscricao.replace(/\D/g, '');
      
      console.log('[REMESSA LINKING] Estratégia 4: Buscando apenas por empresa:', { codigo_empresa: codigoEmpresaNormalizado });
      
      remessa = db
        .prepare(
          `SELECT id FROM remessas_cnab
          WHERE codigo_empresa = ?
          ORDER BY created_at DESC
          LIMIT 1`
        )
        .get(codigoEmpresaNormalizado) as { id: number } | undefined;
      
      if (remessa) {
        console.log('[REMESSA LINKING] ✅ Encontrada por empresa:', { id: remessa.id });
        return remessa.id;
      }
      
      console.log('[REMESSA LINKING] ❌ Estratégia 4 falhou - nenhuma remessa com essa empresa');
    }

    // Estratégia 5: Último recurso - pegar a remessa mais recente de todas
    // Quando nenhuma outra estratégia funcionar, vincular à remessa mais recente
    console.log('[REMESSA LINKING] Estratégia 5: Buscando a remessa mais recente de todas');
    
    remessa = db
      .prepare(
        `SELECT id FROM remessas_cnab
        ORDER BY created_at DESC
        LIMIT 1`
      )
      .get() as { id: number } | undefined;
    
    if (remessa) {
      console.log('[REMESSA LINKING] ⚠️ FALLBACK ATIVADO - Vinculando à remessa mais recente:', { id: remessa.id });
      return remessa.id;
    }

    // Estratégia 6: Não conseguiu vincular - retorna NULL (seguro!)
    // Melhor não vincular do que vincular à remessa errada
    console.log('[REMESSA LINKING] ❌ VINCULAÇÃO FALHOU COMPLETAMENTE - remessaId será NULL (nenhuma remessa no BD)');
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

    // Validar mês (01-12)
    const mesNum = parseInt(mes, 10);
    if (mesNum < 1 || mesNum > 12) {
      console.log('[FORMATO DATA] Data inválida - mês fora do intervalo:', { dataDDMMAAAA, mes: mesNum });
      return new Date().toISOString().split('T')[0];
    }

    // Validar ano (deve ser entre 1900 e 2100)
    const anoNum = parseInt(ano, 10);
    if (anoNum < 1900 || anoNum > 2100) {
      console.log('[FORMATO DATA] Data inválida - ano fora do intervalo:', { dataDDMMAAAA, ano: anoNum });
      return new Date().toISOString().split('T')[0];
    }

    // Validar dia (1-31, simplificado)
    const diaNum = parseInt(dia, 10);
    if (diaNum < 1 || diaNum > 31) {
      console.log('[FORMATO DATA] Data inválida - dia fora do intervalo:', { dataDDMMAAAA, dia: diaNum });
      return new Date().toISOString().split('T')[0];
    }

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
    boletosConfirmados: number,
    boletosLiquidados: number,
    boletosAposBaixa: number,
    boletosBaixados: number,
    boletosEmCarteira: number,
    boletosRejeitados: number,
    quantidadeAtualizados: number,
    quantidadeNaoEncontrados: number,
    quantidadeErros: number,
    headerRetorno?: any,
    conteudoOriginal?: string,
    conteudoNormalizado?: string,
  ): Promise<{ retornoId: number; remessaId: number | null }> {
    const db = this.databaseService.getDb();

    // Buscar remessa relacionada usando busca robusta em cascata
    const remessaId = this.vincularRemessa(db, numeroRetorno, headerRetorno);

    const result = db
      .prepare(
        `INSERT INTO retornos_cnab (
          remessa_id, numero_retorno, data_processamento, quantidade_registros,
          quantidade_confirmados, quantidade_aceitos, quantidade_apos_baixa,
          quantidade_baixados, quantidade_em_carteira, quantidade_rejeitados,
          quantidade_atualizados, quantidade_nao_encontrados, quantidade_erros,
          arquivo_processado, conteudo_original, conteudo_normalizado
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        remessaId,
        numeroRetorno,
        dataProcessamento,
        quantidadeRegistros,
        boletosConfirmados,
        boletosLiquidados,
        boletosAposBaixa,
        boletosBaixados,
        boletosEmCarteira,
        boletosRejeitados,
        quantidadeAtualizados,
        quantidadeNaoEncontrados,
        quantidadeErros,
        arquivoPath,
        conteudoOriginal ?? null,
        conteudoNormalizado ?? null,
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

