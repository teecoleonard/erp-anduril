import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { BoletosService, Boleto } from '../../boletos/boletos.service';
import { CadastroContratualService, CadastroContratual } from '../../clientes/cadastro-contratual.service';
import { ConfigService } from '@nestjs/config';
import { BaseGeradorRemessa, DadosEmpresa } from './geradores/base-gerador.interface';
import { SicoobGeradorRemessa } from './geradores/sicoob-gerador';
import { RemessaValidator } from './validators/remessa.validator';
import { validarCPF, validarCNPJ } from '../../common/validators/cpf-cnpj.validator';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';

/**
 * Service para geração de remessas CNAB
 * 
 * NOTA: Por enquanto, apenas o Sicoob está implementado.
 * A estrutura permite adicionar outros bancos no futuro.
 */
@Injectable()
export class RemessaService {
  private geradores: Map<string, BaseGeradorRemessa>;

  constructor(
    private readonly databaseService: DatabaseService,
    private readonly boletosService: BoletosService,
    private readonly cadastroContratualService: CadastroContratualService,
    private readonly configService: ConfigService,
    private readonly sicoobGerador: SicoobGeradorRemessa,
  ) {
    // Registrar geradores disponíveis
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
   * @param codigoBanco Código do banco (opcional, usa env se não fornecido)
   * @returns Caminho do arquivo gerado e dados da remessa
   */
  async gerarRemessa(boletoIds: number[], codigoBanco?: string): Promise<{
    remessaId: number;
    numeroRemessa: string;
    arquivoPath: string;
    quantidadeBoletos: number;
  }> {
    const db = this.databaseService.getDb();
    const codigoBancoFinal = codigoBanco || this.configService.get<string>('BANCO_CODIGO', '756');
    const gerador = this.geradores.get(codigoBancoFinal);

    if (!gerador) {
      const bancosDisponiveis = Array.from(this.geradores.keys()).join(', ');
      throw new BadRequestException(
        `Gerador de remessa não encontrado para o banco ${codigoBancoFinal}. Bancos disponíveis: ${bancosDisponiveis}`,
      );
    }

    // Buscar boletos
    const boletos: (Boleto & { cliente?: CadastroContratual })[] = [];
    for (const boletoId of boletoIds) {
      const boleto = await this.boletosService.findOne(boletoId);
      const cliente = await this.cadastroContratualService.findOne(boleto.cliente_id);
      boletos.push({ ...boleto, cliente });
    }

    // Validar boletos
    RemessaValidator.validarBoletos(boletos, codigoBancoFinal);
    RemessaValidator.validarBancoUnico(boletos, codigoBancoFinal);

    // Obter dados da empresa (configuráveis via env)
    const tipoInscricao = this.configService.get<'1' | '2'>('EMPRESA_TIPO_INSCRICAO', '2'); // 2 = CNPJ por padrão
    const numeroInscricao = this.configService.get<string>('EMPRESA_NUMERO_INSCRICAO', '00000000000000');

    // Validar CPF/CNPJ da empresa
    if (tipoInscricao === '1') {
      if (!validarCPF(numeroInscricao)) {
        throw new BadRequestException(
          'CPF da empresa inválido. Verifique a configuração EMPRESA_NUMERO_INSCRICAO no .env',
        );
      }
    } else if (tipoInscricao === '2') {
      if (!validarCNPJ(numeroInscricao)) {
        throw new BadRequestException(
          'CNPJ da empresa inválido. Verifique a configuração EMPRESA_NUMERO_INSCRICAO no .env',
        );
      }
    }

    const dadosEmpresa: DadosEmpresa = {
      tipoInscricao,
      numeroInscricao,
      codigoTransmissao: this.configService.get<string>('EMPRESA_CODIGO_TRANSMISSAO', '00000000000000000000'),
      // NOTA: Layout CNAB 240 Sicoob requer 30 bytes para nomeEmpresa (posições 73-102 no Header Arquivo e 74-103 no Header Lote)
      nomeEmpresa: this.configService.get<string>('EMPRESA_NOME', 'EMPRESA LTDA').substring(0, 30),
      agencia: this.configService.get<string>('SICOOB_AGENCIA', '00000'),
      digitoAgencia: this.configService.get<string>('SICOOB_DIGITO_AGENCIA', ''),
      contaCorrente: this.configService.get<string>('SICOOB_CONTA_CORRENTE', '000000000'),
      digitoConta: this.configService.get<string>('SICOOB_DIGITO_CONTA', ''),
      carteira: this.configService.get<string>('SICOOB_CARTEIRA', '01'),
    };

    // Gerar número de remessa único
    const numeroRemessa = this.gerarNumeroRemessa();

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

    for (const boleto of boletos) {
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
    const trailerLote = gerador.gerarTrailerLote(1, quantidadeRegistrosLote, somaValores, boletos.length);
    linhas.push(gerador.formatarLinha(trailerLote));

    // Trailer do arquivo
    // Quantidade total de registros no arquivo: Header arquivo (1) + todos os registros do lote
    const quantidadeRegistrosArquivo = 1 + quantidadeRegistrosLote; // Header arquivo + registros do lote
    const trailerArquivo = gerador.gerarTrailerArquivo(1, quantidadeRegistrosArquivo);
    linhas.push(gerador.formatarLinha(trailerArquivo));

    // Salvar arquivo
    const arquivoPath = await this.salvarArquivo(linhas, numeroRemessa);

    // Registrar remessa no banco
    const remessaId = await this.registrarRemessa(
      db,
      numeroRemessa,
      boletos.length,
      somaValores,
      arquivoPath,
      boletoIds,
    );

    return {
      remessaId,
      numeroRemessa,
      arquivoPath,
      quantidadeBoletos: boletos.length,
    };
  }

  /**
   * Gera número de remessa único
   */
  private gerarNumeroRemessa(): string {
    const data = new Date();
    const ano = data.getFullYear();
    const timestamp = Date.now().toString().slice(-8);
    return `REM${ano}${timestamp}`;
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
   * Salva arquivo de remessa no sistema de arquivos
   */
  private async salvarArquivo(linhas: string[], numeroRemessa: string): Promise<string> {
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

    // Nome do arquivo
    const nomeArquivo = `${numeroRemessa}_${ano}${mes}${dia}.txt`;
    const arquivoPath = path.join(subDir, nomeArquivo);

    // Salvar arquivo
    const conteudo = linhas.join('\r\n'); // CNAB usa CRLF
    fs.writeFileSync(arquivoPath, conteudo, 'utf8');

    return arquivoPath;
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
    boletoIds: number[],
  ): Promise<number> {
    const dataGeracao = new Date().toISOString().split('T')[0];

    // Inserir remessa
    const result = db
      .prepare(
        `INSERT INTO remessas_cnab (
          numero_remessa, data_geracao, quantidade_boletos, valor_total,
          arquivo_gerado, status
        ) VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .run(
        numeroRemessa,
        dataGeracao,
        quantidadeBoletos,
        valorTotal,
        arquivoPath,
        'pendente',
      );

    const remessaId = result.lastInsertRowid as number;

    // Inserir relação remessa-boleto
    const insertRemessaBoleto = db.prepare(
      'INSERT INTO remessa_boletos (remessa_id, boleto_id) VALUES (?, ?)',
    );

    for (const boletoId of boletoIds) {
      insertRemessaBoleto.run(remessaId, boletoId);
    }

    return remessaId;
  }
}

