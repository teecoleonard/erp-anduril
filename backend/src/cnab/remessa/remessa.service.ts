import { Injectable, BadRequestException, NotFoundException, Inject, forwardRef } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { BoletosService } from '../../boletos/boletos.service';
import { CadastroContratualService } from '../../clientes/cadastro-contratual.service';
import { ConfigService } from '@nestjs/config';
import type { BaseGeradorRemessa, BoletoRemessa, DadosEmpresa } from './geradores/base-gerador.interface';
import { SicoobGeradorRemessa } from './geradores/sicoob-gerador';
import { RemessaValidator } from './validators/remessa.validator';
import { BancoProviderFactory } from '../../boletos/providers/banco-provider.factory';
import { BancoProvider } from '../../boletos/providers/banco-provider.interface';
import { EmpresaService } from '../../empresa/empresa.service';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { randomUUID } from 'crypto';

/**
 * Service para geração de remessas CNAB
 * 
 * PADRÃO DE DATA:
 * - Todas as datas usam formato YYYY-MM-DD (ISO 8601 date only, sem timezone)
 * - Representa data local sem timezone (evita problemas com UTC offset)
 * - Frontend e backend devem usar o mesmo padrão para garantir consistência
 * - Comparações de data usam string comparison direto (lexicographically safe)
 * 
 * NOTA: Por enquanto, apenas o Sicoob está implementado.
 * A estrutura permite adicionar outros bancos no futuro.
 */
@Injectable()
export class RemessaService {
  private geradores: Map<string, BaseGeradorRemessa>;
  private readonly NOSSO_NUMERO_SEQUENCIAL_MINIMO = 262;

  constructor(
    private readonly databaseService: DatabaseService,
    private readonly boletosService: BoletosService,
    private readonly cadastroContratualService: CadastroContratualService,
    private readonly configService: ConfigService,
    private readonly sicoobGerador: SicoobGeradorRemessa,
    private readonly bancoProviderFactory: BancoProviderFactory,
    @Inject(forwardRef(() => EmpresaService))
    private readonly empresaService: EmpresaService,
  ) {
    // Registrar geradores disponÃ­veis
    this.geradores = new Map();
    this.geradores.set('756', sicoobGerador);

    // ============================================
    // ADICIONAR NOVOS BANCOS AQUI NO FUTURO
    // ============================================
    // Exemplo:
    // this.geradores.set('001', bancoDoBrasilGerador);
    // this.geradores.set('237', bradescoGerador);
  }

  /**
   * Gera arquivo de remessa CNAB 240
   * @param boletoIds Lista de IDs de boletos
   * @param codigoBanco CÃ³digo do banco (opcional, usa env se nÃ£o fornecido)
   * @param dataInicial Data inicial para documentaÃ§Ã£o (opcional)
   * @param dataFinal Data final para documentaÃ§Ã£o (opcional)
   * @param serieTitulos SÃ©rie dos tÃ­tulos para identificaÃ§Ã£o (opcional)
   * @param nomeArquivo Nome sugerido para o arquivo (opcional, serÃ¡ usado se fornecido)
   * @returns Caminho do arquivo gerado e dados da remessa
   */
  private async gerarUUID(): Promise<string> {
    return randomUUID();
  }

  /**
   * Gera arquivo de remessa CNAB 240
   * @param boletoIds Lista de IDs de boletos
   * @param codigoBanco CÃ³digo do banco (opcional, usa env se nÃ£o fornecido)
   * @param dataInicial Data inicial para documentaÃ§Ã£o (opcional)
   * @param dataFinal Data final para documentaÃ§Ã£o (opcional)
   * @param serieTitulos SÃ©rie dos tÃ­tulos para identificaÃ§Ã£o (opcional)
   * @param nomeArquivo Nome sugerido para o arquivo (opcional, serÃ¡ usado se fornecido)
   * @returns Caminho do arquivo gerado e dados da remessa
   */
  async gerarRemessa(
    boletoIds: number[],
    codigoBanco?: string,
    dataInicial?: string,
    dataFinal?: string,
    serieTitulos?: string,
    nomeArquivo?: string,
    extensaoArquivo?: 'txt' | 'REM',
  ): Promise<{
    remessaId: number;
    numeroRemessa: string;
    arquivoPath: string;
    quantidadeBoletos: number;
  }> {
    const db = this.databaseService.getDb();
    
    // Iniciar transação com lock exclusivo para evitar race conditions
    // BEGIN IMMEDIATE garante que nenhuma outra transação consegue escrever
    db.exec('BEGIN IMMEDIATE TRANSACTION');
    
    try {
      const codigoBancoFinal = codigoBanco || this.configService.get<string>('BANCO_CODIGO', '756');
      const gerador = this.geradores.get(codigoBancoFinal);

      if (!gerador) {
        const bancosDisponiveis = Array.from(this.geradores.keys()).join(', ');
        throw new BadRequestException(
          `Gerador de remessa nÃ£o encontrado para o banco ${codigoBancoFinal}. Bancos disponÃ­veis: ${bancosDisponiveis}`,
        );
      }

      // Deduplicar IDs de boletos: remove duplicatas mantendo ordem
      // Isso evita validações inconsistentes e melhora performance
      const boletoIdsUnicos = Array.from(new Set(boletoIds));
      if (boletoIdsUnicos.length !== boletoIds.length) {
        // Log para observabilidade: detectar se há duplicatas
        const duplicatas = boletoIds.length - boletoIdsUnicos.length;
        console.warn(`Removidas ${duplicatas} IDs de boletos duplicados na remessa`);
      }

      // IMPORTANTE: Atualizar boletos vencidos ANTES da validação
      // Isso garante que o status estÃ¡ correto no momento da validação
      // Evita race condition onde boletos selecionados como 'aberto' são marcados como 'vencido'
      // durante o processamento e então falham na validação
      await this.boletosService.atualizarBoletosVencidos();
      
      // Muito mais eficiente que buscar um por um em um loop
      const boletos: BoletoRemessa[] =
        await this.boletosService.findByIds(boletoIdsUnicos);

      // NOVO: Aplicar filtro de data de vencimento se fornecido
      let boletosFiltered = boletos;
      if (dataInicial || dataFinal) {
        boletosFiltered = boletos.filter(boleto => {
          const dataVencimento = boleto.data_vencimento;
          
          // Se data_inicial foi fornecida, boleto deve estar >= data_inicial
          if (dataInicial && dataVencimento < dataInicial) {
            return false;
          }
          
          // Se data_final foi fornecida, boleto deve estar <= data_final
          if (dataFinal && dataVencimento > dataFinal) {
            return false;
          }
          
          return true;
        });
        
        console.log(`[CNAB REMESSA] Filtro de data: ${dataInicial || '*'} a ${dataFinal || '*'} | ${boletos.length} â†’ ${boletosFiltered.length} boletos`);
        
        // Debug: Se nenhum boleto passou no filtro, mostrar datas disponÃ­veis
        if (boletosFiltered.length === 0 && boletos.length > 0) {
          const datasDisponiveis = boletos
            .map(b => b.data_vencimento)
            .sort();
          console.warn(`[CNAB REMESSA] AVISO: Nenhum boleto no periodo. Datas disponiveis: ${datasDisponiveis[0]} a ${datasDisponiveis[datasDisponiveis.length - 1]}`);
        }
      }

      // Validar boletos com status atualizado
      // NOTA: Não validamos codigo_barras e linha_digitavel aqui, pois serão gerados automaticamente
      
      // NOVO: Validar que há boletos ANTES de processar filtro
      if (!boletosFiltered || boletosFiltered.length === 0) {
        const debugInfo = dataInicial || dataFinal 
          ? ` apÃ³s aplicar filtro de data (${dataInicial || '?'} atÃ© ${dataFinal || '?'})`
          : '';
        throw new BadRequestException(
          `Nenhum boleto disponÃ­vel${debugInfo}. ` +
          `Verifique se os boletos existem e estÃ£o com status 'aberto'.`
        );
      }
      
      RemessaValidator.validarBoletos(boletosFiltered, codigoBancoFinal);

      // Obter dados da empresa do banco de dados ANTES de processar os boletos
      // IMPORTANTE: Dados da empresa DEVEM estar no banco (preenchidos pelo frontend)
      // Não há fallback para .env - os dados são obrigatórios no banco
      const dadosEmpresaDb = await this.empresaService.findOne();
      
      if (!dadosEmpresaDb) {
        throw new BadRequestException(
          'Dados da empresa não encontrados. Configure os dados da empresa no sistema antes de gerar remessas CNAB.'
        );
      }

      // Validar que todos os campos obrigatórios estão preenchidos
      if (!dadosEmpresaDb.tipo_inscricao || !dadosEmpresaDb.numero_inscricao || !dadosEmpresaDb.nome_empresa) {
        throw new BadRequestException(
          'Dados da empresa incompletos. Verifique se todos os campos obrigatórios estão preenchidos.'
        );
      }

      // Converter dados do banco para formato esperado pelo gerador
      // Dados do Sicoob: usar do banco se disponÃ­vel, serão usar .env como fallback
      const dadosEmpresa: DadosEmpresa = {
        tipoInscricao: dadosEmpresaDb.tipo_inscricao as '1' | '2',
        numeroInscricao: dadosEmpresaDb.numero_inscricao,
        codigoTransmissao: dadosEmpresaDb.codigo_transmissao || '00000000000000000000',
        nomeEmpresa: (dadosEmpresaDb.nome_empresa || 'EMPRESA LTDA').substring(0, 30),
        agencia: dadosEmpresaDb.agencia || '00000',
        digitoAgencia: dadosEmpresaDb.digito_agencia || '',
        contaCorrente: dadosEmpresaDb.conta_corrente || '000000000',
        digitoConta: dadosEmpresaDb.digito_conta || '',
        carteira: (dadosEmpresaDb.carteira && dadosEmpresaDb.carteira.trim() !== '') 
          ? dadosEmpresaDb.carteira 
          : this.configService.get<string>('SICOOB_CARTEIRA', '1'),
        // Dados do Sicoob: priorizar banco de dados, fallback para .env
        // Se campo estiver null, undefined ou string vazia, usa fallback do .env
        codigoCooperativa: (dadosEmpresaDb.codigo_cooperativa && dadosEmpresaDb.codigo_cooperativa.trim() !== '') 
          ? dadosEmpresaDb.codigo_cooperativa 
          : this.configService.get<string>('SICOOB_COOPERATIVA', '0001'),
        codigoCliente: (dadosEmpresaDb.codigo_cliente && dadosEmpresaDb.codigo_cliente.trim() !== '') 
          ? dadosEmpresaDb.codigo_cliente 
          : this.configService.get<string>('SICOOB_CODIGO_CLIENTE', '0000000001'),
        modalidade: (dadosEmpresaDb.modalidade && dadosEmpresaDb.modalidade.trim() !== '') 
          ? dadosEmpresaDb.modalidade 
          : this.configService.get<string>('SICOOB_MODALIDADE', '01'),
      };

      // Processar boletos (gerar nosso número, código de barras, etc.) usando dados da empresa
      const provider = this.bancoProviderFactory.getProvider();
      let proximoSequencialNossoNumero = this.obterProximoSequencialNossoNumero(db, provider, dadosEmpresa);
      
      for (let i = 0; i < boletosFiltered.length; i++) {
        const boleto = boletosFiltered[i];
        const cliente = await this.cadastroContratualService.findOne(boleto.cliente_id);
        const dadosContratoTerreno = db
          .prepare(
            `SELECT
               c.id as contrato_id,
               c.terreno_id,
               c.quantidade_parcelas,
               t.lote,
               t.quadra
             FROM contratos c
             LEFT JOIN terrenos t ON t.id = c.terreno_id
             WHERE c.id = ?`,
          )
          .get(boleto.contrato_id) as {
            contrato_id: number;
            terreno_id: number;
            quantidade_parcelas: number;
            lote?: string | null;
            quadra?: string | null;
          } | undefined;
        
        // Gerar nosso número se não existir (só deve ser gerado quando CNAB for gerado)
        if (!boleto.nosso_numero) {
          const nossoNumero = provider.gerarNossoNumero(proximoSequencialNossoNumero, boleto.contrato_id, {
            codigoCooperativa: dadosEmpresa.codigoCooperativa || undefined,
            codigoCliente: dadosEmpresa.codigoCliente || undefined,
          });
          // Atualizar boleto no banco com nosso número gerado
          const db = this.databaseService.getDb();
          db.prepare('UPDATE boletos SET nosso_numero = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
            .run(nossoNumero, boleto.id);
          boleto.nosso_numero = nossoNumero;
          proximoSequencialNossoNumero++;
        }
        
        // Gerar código de barras e linha digitável se não existirem
        if (!boleto.codigo_barras || !boleto.linha_digitavel) {
          const dadosSicoob: { carteira?: string; codigoCooperativa?: string; modalidade?: string; codigoCliente?: string } = {};
          if (dadosEmpresa.carteira) dadosSicoob.carteira = dadosEmpresa.carteira;
          if (dadosEmpresa.codigoCooperativa) dadosSicoob.codigoCooperativa = dadosEmpresa.codigoCooperativa;
          if (dadosEmpresa.modalidade) dadosSicoob.modalidade = dadosEmpresa.modalidade;
          if (dadosEmpresa.codigoCliente) dadosSicoob.codigoCliente = dadosEmpresa.codigoCliente;
          
          const codigoBarras = provider.calcularCodigoBarras(boleto, dadosSicoob);
          const linhaDigitavel = provider.calcularLinhaDigitavel(codigoBarras);
          
          // Atualizar boleto no banco
          const db = this.databaseService.getDb();
          db.prepare('UPDATE boletos SET codigo_barras = ?, linha_digitavel = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
            .run(codigoBarras, linhaDigitavel, boleto.id);
          boleto.codigo_barras = codigoBarras;
          boleto.linha_digitavel = linhaDigitavel;
        }
        
        boletosFiltered[i] = {
          ...boleto,
          cliente,
          contrato: dadosContratoTerreno
            ? {
                id: dadosContratoTerreno.contrato_id,
                terreno_id: dadosContratoTerreno.terreno_id,
                quantidade_parcelas: dadosContratoTerreno.quantidade_parcelas,
              }
            : undefined,
          terreno: dadosContratoTerreno
            ? {
                id: dadosContratoTerreno.terreno_id,
                lote: dadosContratoTerreno.lote || undefined,
                quadra: dadosContratoTerreno.quadra || undefined,
              }
            : undefined,
        };
      }

      // Validar campos gerados DEPOIS da geração
      // Isso garante que todos os campos necessários foram gerados corretamente
      RemessaValidator.validarCamposGerados(boletosFiltered);
      RemessaValidator.validarBancoUnico(boletosFiltered, codigoBancoFinal);

      // Gerar número de remessa único
      const numeroRemessa = await this.gerarNumeroRemessa();

      // Gerar número sequencial do arquivo
      const numeroSequencialArquivo = await this.obterProximoNumeroSequencial();

      // Gerar linhas do arquivo
      const linhas: string[] = [];

      // Header do arquivo
      const headerArquivo = gerador.gerarHeaderArquivo(dadosEmpresa, numeroSequencialArquivo);
      linhas.push(gerador.formatarLinha(headerArquivo));

      // Header do lote
      const headerLote = gerador.gerarHeaderLote(dadosEmpresa, 1, numeroRemessa);
      linhas.push(gerador.formatarLinha(headerLote));

      // Segmentos P e Q para cada boleto
      // IMPORTANTE: O número sequencial do registro (posições 9-13) aplica-se APENAS aos registros tipo 3 (segmentos)
      // Deve começar em 1 para o primeiro segmento P e incrementar para cada segmento subsequente (P, Q, P, Q...)
      // Header arquivo (tipo 0), Header lote (tipo 1), Trailer lote (tipo 5) e Trailer arquivo (tipo 9) NÃO são contados
      let sequencialSegmento = 0; // Começar em 0, será incrementado para 1 no primeiro segmento
      let somaValores = 0;
      let quantidadeRegistrosLote = 2; // Header lote (1) + será incrementado para cada segmento e trailer

      for (const boleto of boletosFiltered) {
        // Segmento P
        sequencialSegmento++;
        quantidadeRegistrosLote++;
        const segmentoP = gerador.gerarSegmentoP(boleto, sequencialSegmento, dadosEmpresa);
        linhas.push(gerador.formatarLinha(segmentoP));
        somaValores += boleto.valor_parcela;

        // Segmento Q
        sequencialSegmento++;
        quantidadeRegistrosLote++;
        const segmentoQ = gerador.gerarSegmentoQ(boleto, sequencialSegmento);
        linhas.push(gerador.formatarLinha(segmentoQ));

        // Segmento R (Descontos e Multas)
        sequencialSegmento++;
        quantidadeRegistrosLote++;
        const segmentoR = gerador.gerarSegmentoR(boleto, sequencialSegmento);
        linhas.push(gerador.formatarLinha(segmentoR));

        // Segmento S (Mensagens)
        sequencialSegmento++;
        quantidadeRegistrosLote++;
        const segmentoS = gerador.gerarSegmentoS(boleto, sequencialSegmento);
        linhas.push(gerador.formatarLinha(segmentoS));
      }

      // Trailer do lote
      quantidadeRegistrosLote++; // Trailer lote também conta no total de registros do lote
      const trailerLote = gerador.gerarTrailerLote(1, quantidadeRegistrosLote, somaValores, boletosFiltered.length);
      linhas.push(gerador.formatarLinha(trailerLote));

      // Trailer do arquivo
      // Quantidade total de registros no arquivo: Header arquivo (1) + todos os registros do lote
      const quantidadeRegistrosArquivo = 1 + quantidadeRegistrosLote; // Header arquivo + registros do lote
      const trailerArquivo = gerador.gerarTrailerArquivo(1, quantidadeRegistrosArquivo);
      linhas.push(gerador.formatarLinha(trailerArquivo));

      // Salvar arquivo (usa nome fornecido ou gera automaticamente)
      const { arquivoPath, conteudo } = await this.salvarArquivo(
        linhas,
        numeroRemessa,
        nomeArquivo,
        extensaoArquivo,
      );

      // Registrar remessa no banco
      const remessaId = await this.registrarRemessa(
        db,
        numeroRemessa,
        boletosFiltered.length,
        somaValores,
        arquivoPath,
        conteudo,
        boletoIds,
        dataInicial,
        dataFinal,
        serieTitulos,
      );

      const resultado = {
        remessaId,
        numeroRemessa,
        arquivoPath,
        quantidadeBoletos: boletosFiltered.length,
      };
      
      db.exec('COMMIT');
      return resultado;
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }

  /**
   * Windows reserved device names que não podem ser usados como nomes de arquivo
   * Fonte: https://docs.microsoft.com/en-us/windows/win32/fileio/naming-a-file
   */
  private readonly WINDOWS_RESERVED_NAMES = new Set([
    'CON', 'PRN', 'AUX', 'NUL',
    'COM1', 'COM2', 'COM3', 'COM4', 'COM5', 'COM6', 'COM7', 'COM8', 'COM9',
    'LPT1', 'LPT2', 'LPT3', 'LPT4', 'LPT5', 'LPT6', 'LPT7', 'LPT8', 'LPT9',
  ]);

  /**
   * Valida e sanitiza nome do arquivo para prevenir path traversal e caracteres inválidos
   * @param nomeArquivoSugerido Nome sugerido pelo usuário
   * @param extensaoArquivo Extensão do arquivo validada (txt ou REM)
   * @returns Nome sanitizado ou null se inválido após sanitização
   */
  private sanitizarNomeArquivo(nomeArquivoSugerido: string, extensaoArquivo: 'txt' | 'REM'): string | null {
    if (!nomeArquivoSugerido || !nomeArquivoSugerido.trim()) {
      return null;
    }

    let nomeSanitizado = nomeArquivoSugerido.trim();
    
    // Remover path traversal sequences (../, ..\\, etc.)
    nomeSanitizado = nomeSanitizado.replace(/\.\./g, '');
    
    // Remover separadores de caminho (/, \\)
    nomeSanitizado = nomeSanitizado.replace(/[/\\]/g, '');
    
    // Remover caracteres de controle e caracteres especiais perigosos
    nomeSanitizado = nomeSanitizado.replace(/[<>:"|?*\x00-\x1f]/g, '');
    
    // Trim pontos e espaços no início e fim (Windows)
    nomeSanitizado = nomeSanitizado.replace(/^[\s.]+/, '').replace(/[\s.]+$/, '');
    
    // Garantir que não está vazio após sanitização
    if (!nomeSanitizado || nomeSanitizado.length === 0) {
      return null;
    }

    // Limitar tamanho do nome (máximo 100 caracteres antes da extensão)
    if (nomeSanitizado.length > 100) {
      nomeSanitizado = nomeSanitizado.substring(0, 100);
    }
    
    // Remove extensão se fornecida e adiciona a extensão validada (enum enforced)
    const nomeSemExtensao = nomeSanitizado.replace(/\.(txt|rem|TXT|REM)$/i, '');
    
    // Validar contra nomes de dispositivos Windows reservados
    const nomeBase = nomeSemExtensao.toUpperCase();
    if (this.WINDOWS_RESERVED_NAMES.has(nomeBase)) {
      throw new BadRequestException(
        `Nome de arquivo inválido: "${nomeSemExtensao}" é um nome de dispositivo reservado do Windows. ` +
        `Escolha um nome diferente.`
      );
    }
    
    return `${nomeSemExtensao}.${extensaoArquivo}`;
  }

  /**
   * Gera número de remessa único usando UUID v4
   * Formato: REM-{UUID}
   * Exemplo: REM-550e8400-e29b-41d4-a716-446655440000
   * 
   * VANTAGENS do UUID:
   * - Garantidamente único em qualquer contexto (não depende de ID sequencial)
   * - Não depende de timezone ou relógio do servidor
   * - Não tem risco de duplicação mesmo com múltiplas instâncias
   * - Pode ser gerado offline sem acesso ao banco
   */ 
  private async gerarNumeroRemessa(): Promise<string> {
    const uuid = await this.gerarUUID();
    return `REM-${uuid}`;
  }

  /**
   * Obtém próximo número sequencial do arquivo
   */
  private async obterProximoNumeroSequencial(): Promise<number> {
    const db = this.databaseService.getDb();
    const ultimaRemessa = db
      .prepare('SELECT numero_remessa FROM remessas_cnab ORDER BY id DESC LIMIT 1')
      .get() as { numero_remessa: string } | undefined;

    if (!ultimaRemessa) {
      return 1;
    }

    // Extrair número sequencial do nome da remessa ou usar ID
    const ultimoId = db
      .prepare('SELECT id FROM remessas_cnab ORDER BY id DESC LIMIT 1')
      .get() as { id: number } | undefined;

    return (ultimoId?.id || 0) + 1;
  }

  /**
   * Obtém o próximo sequencial do nosso número aplicando piso mínimo para homologação.
   * Regra: max(ultimoSequencial + 1, 262)
   */
  private obterProximoSequencialNossoNumero(
    db: ReturnType<typeof this.databaseService.getDb>,
    provider: BancoProvider,
    dadosEmpresa: DadosEmpresa,
  ): number {
    const ultimoNossoNumero = db
      .prepare(
        `SELECT nosso_numero
           FROM boletos
          WHERE nosso_numero IS NOT NULL
            AND TRIM(nosso_numero) != ''
          ORDER BY id DESC`,
      )
      .all() as { nosso_numero: string }[];

    let ultimoSequencial = 0;

    for (const registro of ultimoNossoNumero) {
      const sequencial = this.extrairSequencialNossoNumero(registro.nosso_numero, provider, dadosEmpresa);
      if (sequencial > ultimoSequencial) {
        ultimoSequencial = sequencial;
      }
    }

    return Math.max(ultimoSequencial + 1, this.NOSSO_NUMERO_SEQUENCIAL_MINIMO);
  }


  /**
   * Extrai parte sequencial considerando formatos legados e padrÃ£o atual do Sicoob.
   */
  private extrairSequencialNossoNumero(
    nossoNumero: string,
    provider: BancoProvider,
    dadosEmpresa: DadosEmpresa,
  ): number {
    if (!nossoNumero) {
      return 0;
    }

    const numeroLimpo = nossoNumero.replace(/\D/g, '');
    if (numeroLimpo.length === 0) {
      return 0;
    }

    if (numeroLimpo.length >= 8) {
      const sequencialComDv = Number(numeroLimpo.slice(0, 7)) || 0;
      const numeroGeradoNoPadraoAtual = provider
        .gerarNossoNumero(sequencialComDv, 0, {
          codigoCooperativa: dadosEmpresa.codigoCooperativa || undefined,
          codigoCliente: dadosEmpresa.codigoCliente || undefined,
        })
        .replace(/\D/g, '')
        .slice(0, 8);

      if (numeroGeradoNoPadraoAtual === numeroLimpo.slice(0, 8)) {
        return sequencialComDv;
      }

      return Number(numeroLimpo) || 0;
    }

    return Number(numeroLimpo) || 0;
  }

  /**
   * Salva arquivo de remessa no sistema de arquivos
   * @param linhas Linhas do arquivo CNAB
   * @param numeroRemessa NÃºmero da remessa
   * @param nomeArquivoSugerido Nome sugerido pelo usuÃ¡rio (opcional)
   * @param extensaoArquivo ExtensÃ£o do arquivo: 'txt' ou 'REM' (padrÃ£o: 'txt')
   */
  private async salvarArquivo(
    linhas: string[],
    numeroRemessa: string,
    nomeArquivoSugerido?: string,
    extensaoArquivo?: 'txt' | 'REM',
  ): Promise<{ arquivoPath: string; conteudo: string }> {
    const data = new Date();
    const ano = data.getFullYear();
    const mes = String(data.getMonth() + 1).padStart(2, '0');
    const dia = String(data.getDate()).padStart(2, '0');

    // Diretório de remessas
    const baseDir = process.env.NODE_ENV === 'production'
      ? path.join(os.homedir(), 'AppData', 'Roaming', 'erp-anduril', 'remessas')
      : path.join(process.cwd(), 'remessas');

    // Criar diretório se não existir
    if (!fs.existsSync(baseDir)) {
      fs.mkdirSync(baseDir, { recursive: true });
    }

    // Subdiretório por ano/mês
    const subDir = path.join(baseDir, String(ano), mes);
    if (!fs.existsSync(subDir)) {
      fs.mkdirSync(subDir, { recursive: true });
    }

    // Determinar extensão do arquivo (padrão: 'txt')
    // Enum enforcement: apenas 'txt' ou 'REM' são permitidos (validado no DTO)
    const ext = extensaoArquivo === 'REM' ? 'REM' : 'txt';
    
    // Nome do arquivo: usa o sugerido pelo usuário ou gera automaticamente
    let nomeArquivo: string;
    const nomeArquivoSanitizado = nomeArquivoSugerido ? this.sanitizarNomeArquivo(nomeArquivoSugerido, ext) : null;
    
    if (nomeArquivoSanitizado) {
      nomeArquivo = nomeArquivoSanitizado;
    } else {
      // Se sanitização retornou null ou não foi fornecido, gera nome automático
      nomeArquivo = `${numeroRemessa}_${ano}${mes}${dia}.${ext}`;
    }
    
    // Garantir que o caminho final está dentro do diretório permitido
    const arquivoPath = path.join(subDir, nomeArquivo);
    
    // Validação adicional: garantir que o caminho resolvido está dentro do subDir
    // Usa path.relative() para evitar ataques de colisão de nome de diretório e path traversal
    const resolvedPath = path.resolve(arquivoPath);
    const resolvedSubDir = path.resolve(subDir);
    const relativePath = path.relative(resolvedSubDir, resolvedPath);
    
    // Verificar se o caminho relativo não contÃ©m path traversal (..) ou estÃ¡ fora do diretÃ³rio
    // Se comeÃ§ar com .. ou contiver .., significa que estÃ¡ tentando sair do diretÃ³rio permitido
    if (relativePath.startsWith('..') || relativePath.includes('..')) {
      throw new BadRequestException('Nome do arquivo invÃ¡lido: tentativa de path traversal detectada');
    }
    
    // Verificar tambÃ©m que o caminho nÃ£o estÃ¡ vazio (caso edge onde resolvedPath === resolvedSubDir)
    // Isso indicaria que nÃ£o hÃ¡ nome de arquivo vÃ¡lido
    if (relativePath === '') {
      throw new BadRequestException('Nome do arquivo invÃ¡lido: caminho invÃ¡lido detectado');
    }
    
    // ProteÃ§Ã£o adicional contra double extensions: validar extensÃ£o final
    const fileExtension = path.extname(nomeArquivo).toLowerCase();
    const validExtensions = ['.txt', '.rem'];
    if (!validExtensions.includes(fileExtension)) {
      throw new BadRequestException(`ExtensÃ£o de arquivo invÃ¡lida: ${fileExtension}. Use apenas .txt ou .rem`);
    }

    // Salvar arquivo em ASCII (CNAB bancÃ¡rio usa bytes de largura fixa)
    // Normaliza acentuaÃ§Ã£o e garante 240 bytes ASCII por linha antes de gravar.
    const linhasAscii = linhas.map((linha) => this.normalizarLinhaParaAscii(linha));
    this.validarLinhasCnab240(linhasAscii);
    const conteudo = linhasAscii.join('\r\n'); // CNAB usa CRLF
    fs.writeFileSync(arquivoPath, conteudo, { encoding: 'ascii' });

    return { arquivoPath, conteudo };
  }

  /**
   * Normaliza uma linha CNAB para ASCII puro e garante tamanho fixo de 240 posiÃ§Ãµes.
   * Remove diacrÃ­ticos (ex: "Ã§" -> "c") e substitui caracteres nÃ£o ASCII por espaÃ§o.
   */
  private normalizarLinhaParaAscii(linha: string): string {
    const semAcentos = linha.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const asciiSeguro = semAcentos.replace(/[^\x20-\x7E]/g, ' ');
    return asciiSeguro.padEnd(240, ' ').slice(0, 240);
  }

  /**
   * Valida que todas as linhas CNAB possuem exatamente 240 caracteres.
   */
  private validarLinhasCnab240(linhas: string[]): void {
    for (let i = 0; i < linhas.length; i++) {
      if (linhas[i].length !== 240) {
        throw new BadRequestException(
          `Linha CNAB invÃ¡lida na posiÃ§Ã£o ${i + 1}: esperado 240 caracteres, recebido ${linhas[i].length}`,
        );
      }
    }
  }

  /**
   * Registra remessa no banco de dados
   */
  private async registrarRemessa(
    db: ReturnType<typeof this.databaseService.getDb>,
    numeroRemessa: string,
    quantidadeBoletos: number,
    valorTotal: number,
    arquivoPath: string,
    conteudoGerado: string,
    boletoIds: number[],
    dataInicial?: string,
    dataFinal?: string,
    serieTitulos?: string,
  ): Promise<number> {
    const dataGeracao = new Date().toISOString().split('T')[0];

    // Preparar observaÃ§Ãµes com dados adicionais (data_inicial, data_final, serie_titulos)
    const observacoes: string[] = [];
    if (dataInicial) {
      observacoes.push(`Data Inicial: ${dataInicial}`);
    }
    if (dataFinal) {
      observacoes.push(`Data Final: ${dataFinal}`);
    }
    if (serieTitulos) {
      observacoes.push(`SÃ©rie dos TÃ­tulos: ${serieTitulos}`);
    }
    const observacoesStr = observacoes.length > 0 ? observacoes.join(' | ') : null;

    // Buscar dados da empresa para rastreamento
    const dadosEmpresa = await this.empresaService.findOne();
    const codigoEmpresa = dadosEmpresa?.numero_inscricao || null;
    const agencia = dadosEmpresa?.agencia || null;
    const contaCorrente = dadosEmpresa?.conta_corrente || null;

    // Inserir remessa com campos de rastreamento
    const result = db
      .prepare(
        `INSERT INTO remessas_cnab (
          numero_remessa, numero_remessa_original, codigo_empresa, agencia,
          conta_corrente, data_remessa, data_geracao, quantidade_boletos,
          valor_total, arquivo_gerado, conteudo_gerado, status, observacoes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        numeroRemessa,
        numeroRemessa, // numero_remessa_original = nÃºmero Ãºnico gerado
        codigoEmpresa,
        agencia,
        contaCorrente,
        dataGeracao, // data_remessa = data de geraÃ§Ã£o
        dataGeracao,
        quantidadeBoletos,
        valorTotal,
        arquivoPath,
        conteudoGerado,
        'pendente',
        observacoesStr,
      );

    const remessaId = result.lastInsertRowid as number;

    // Inserir relaÃ§Ã£o remessa-boleto
    const insertRemessaBoleto = db.prepare(
      'INSERT INTO remessa_boletos (remessa_id, boleto_id) VALUES (?, ?)',
    );

    for (const boletoId of boletoIds) {
      insertRemessaBoleto.run(remessaId, boletoId);
    }

    return remessaId;
  }
}

