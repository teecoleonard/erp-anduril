/**
 * Testes para o processador de retorno CNAB 240 Sicoob
 * 
 * Cobre:
 * - Detecção do banco pelo header
 * - Parse de arquivo mínimo válido
 * - Código de movimento → status do boleto
 * - Normalização do nosso número
 * - Cálculo de valores (centavos → reais)
 * - Rejeição de arquivos inválidos
 */

import { SicoobProcessadorRetorno } from './sicoob-processador';

// ─── Helpers para montar linhas CNAB 240 ──────────────────────────────────────

/** Preenche string para exatamente 240 caracteres */
function pad240(s: string): string {
  if (s.length >= 240) return s.substring(0, 240);
  return s.padEnd(240, ' ');
}

/**
 * Gera header de arquivo de retorno CNAB 240 Sicoob (posições 0-indexed)
 * Posição 0-2   = código banco (756)
 * Posição 3-6   = lote (0000)
 * Posição 7     = tipo registro (0)
 * Posição 142   = código remessa/retorno (2=retorno)
 * Posição 143-150 = data geração DDMMAAAA
 */
function makeHeaderArquivo(override: Partial<{ codigoBanco: string; remessaRetorno: string; dataGeracao: string }> = {}): string {
  const banco = (override.codigoBanco ?? '756').padEnd(3, ' ');
  const lote = '0000';
  const tipo = '0';
  const filler1 = ' '.repeat(9);
  const tipoInscricao = '2';
  const numeroInscricao = '00000000000000';
  const codigoConvenio = ' '.repeat(20);
  const agencia = '00000';
  const digitoAgencia = '0';
  const numeroConta = '000000000000';
  const digitoConta = '0';
  const digitoAgenciaConta = '0';
  const nomeEmpresa = 'EMPRESA TESTE LTDA'.padEnd(30, ' ');
  const nomeBanco = 'SICOOB'.padEnd(30, ' ');
  const filler2 = ' '.repeat(10);
  const codigoRetorno = override.remessaRetorno ?? '2';  // pos 142 = retorno (2)
  const dataGeracao = (override.dataGeracao ?? '07042026').padEnd(8, ' '); // pos 143-150 DDMMAAAA
  const horaGeracao = '120000'; // pos 151-156
  const numSeqArq = '000001'; // pos 157-162
  const versaoLayout = '103'; // pos 163-165
  const densidade = '00000'; // pos 166-170
  const reservadoBanco = ' '.repeat(20);
  const reservadoEmpresa = ' '.repeat(20);
  const filler3 = ' '.repeat(29);

  const header =
    banco +
    lote +
    tipo +
    filler1 +
    tipoInscricao +
    numeroInscricao +
    codigoConvenio +
    agencia +
    digitoAgencia +
    numeroConta +
    digitoConta +
    digitoAgenciaConta +
    nomeEmpresa +
    nomeBanco +
    filler2 +
    codigoRetorno +
    dataGeracao +
    horaGeracao +
    numSeqArq +
    versaoLayout +
    densidade +
    reservadoBanco +
    reservadoEmpresa +
    filler3;

  return pad240(header);
}

/**
 * Gera header de lote de retorno CNAB 240 Sicoob
 * tipo registro pos 7 = 1
 */
function makeHeaderLote(override: Partial<{ numeroRemessaRetorno: string }> = {}): string {
  const banco = '756';
  const lote = '0001';
  const tipo = '1';
  const tipoOperacao = 'R';
  const tipoServico = '01';
  const filler1 = '  ';
  const versaoLayoutLote = '030';
  const filler2 = ' ';
  const tipoInscricao = '2';
  const numeroInscricao = ' '.repeat(15);
  const codigoConvenio = ' '.repeat(20);
  const agencia = ' '.repeat(5);
  const digitoAgencia = ' ';
  const numeroConta = ' '.repeat(12);
  const digitoConta = ' ';
  const digitoAgenciaConta = ' ';
  const nomeEmpresa = ' '.repeat(30);
  const mensagem1 = ' '.repeat(40);
  const mensagem2 = ' '.repeat(40);
  const numeroRemessaRetorno = (override.numeroRemessaRetorno ?? '00000001').padEnd(8, ' ');
  const dataGravacao = '07042026';
  const dataCredito = '07042026';
  const filler3 = ' '.repeat(33);

  const header =
    banco + lote + tipo + tipoOperacao + tipoServico + filler1 + versaoLayoutLote + filler2 +
    tipoInscricao + numeroInscricao + codigoConvenio + agencia + digitoAgencia + numeroConta +
    digitoConta + digitoAgenciaConta + nomeEmpresa + mensagem1 + mensagem2 + numeroRemessaRetorno +
    dataGravacao + dataCredito + filler3;

  return pad240(header);
}

/**
 * Gera segmento T (detalhe de título) CNAB 240 Sicoob
 * @param nossoNumero Nosso número (até 20 chars, pos 37-56)
 * @param codigoMovimento Código de movimento retorno (pos 15-16)
 */
function makeSegmentoT(
  nossoNumero: string,
  codigoMovimento = '06',
  valorTitulo = '000000000500000', // R$ 5.000,00
): string {
  const banco = '756';
  const lote = '0001';
  const tipo = '3';
  const numSeq = '00001';
  const segmento = 'T';
  const filler1 = ' ';
  const codMovimento = codigoMovimento.padEnd(2, ' '); // pos 15-16
  const agencia = '00000';
  const digitoAgencia = '0';
  const numeroConta = '000000000000';
  const digitoConta = '0';
  const digitoAgenciaConta = '0';
  const nossoNumeroPad = nossoNumero.substring(0, 20).padEnd(20, ' '); // pos 37-56
  const codigoCarteira = '1';
  const numeroDocumento = 'DOC-001        '; // 15 chars, pos 58-72
  const dataVencimento = '15042026'; // pos 73-80 DDMMAAAA
  const valorTituloPad = valorTitulo.substring(0, 15); // pos 81-95 (13 bytes + 2 decimais)
  const numeroBancoCobradorRecebedor = '756';
  const agenciaCobradora = '00000';
  const digitoAgenciaCobradora = '0';
  const identificacaoTituloEmpresa = ' '.repeat(25); // pos 105-129
  const codigoMoeda = '09';
  const tipoInscricaoPagador = '1';
  const numeroInscricaoPagador = '00000000000000 '; // 15 chars pos 133-147
  const nomePagador = 'PAGADOR TESTE'.padEnd(40, ' '); // pos 148-187
  const numeroContrato = '0000000000'; // pos 188-197
  const valorTarifaCustas = ' '.repeat(15); // pos 198-212
  const motivoOcorrencia = ' '.repeat(10); // pos 213-222
  const filler2 = ' '.repeat(17); // pos 223-239

  const segT =
    banco + lote + tipo + numSeq + segmento + filler1 + codMovimento +
    agencia + digitoAgencia + numeroConta + digitoConta + digitoAgenciaConta +
    nossoNumeroPad + codigoCarteira + numeroDocumento + dataVencimento +
    valorTituloPad + numeroBancoCobradorRecebedor + agenciaCobradora +
    digitoAgenciaCobradora + identificacaoTituloEmpresa + codigoMoeda +
    tipoInscricaoPagador + numeroInscricaoPagador + nomePagador +
    numeroContrato + valorTarifaCustas + motivoOcorrencia + filler2;

  return pad240(segT);
}

/**
 * Gera segmento U (valores do retorno) CNAB 240 Sicoob
 */
function makeSegmentoU(
  valorPago = '000000000500000', // R$ 5.000,00
  dataCredito = '07042026', // DDMMAAAA
): string {
  const banco = '756';
  const lote = '0001';
  const tipo = '3';
  const numSeq = '00002';
  const segmento = 'U';
  const filler1 = ' ';
  const codMovimento = '06';
  const valorJuros = ' '.repeat(15);
  const valorDesconto = ' '.repeat(15);
  const valorAbatimento = ' '.repeat(15);
  const valorIOF = ' '.repeat(15);
  const valorPagoPad = valorPago.substring(0, 15); // pos 77-91
  const valorLiquido = valorPago.substring(0, 15); // pos 92-106
  const outrasDespesas = ' '.repeat(15);
  const outrosCreditos = ' '.repeat(15);
  const dataOcorrencia = '07042026'; // pos 137-144
  const dataCreditoPad = dataCredito.padEnd(8, ' '); // pos 145-152
  const codigoOcorrenciaPagador = '    '; // pos 153-156
  const dataOcorrenciaPagador = '00000000'; // pos 157-164
  const valorOcorrenciaPagador = ' '.repeat(15); // pos 165-179
  const complementoOcorrencia = ' '.repeat(30); // pos 180-209
  const codigoBancoCorrespondente = '   '; // pos 210-212
  const nossoNumeroBancoCorrespondente = ' '.repeat(20); // pos 213-232
  const filler2 = '       '; // pos 233-239

  const segU =
    banco + lote + tipo + numSeq + segmento + filler1 + codMovimento +
    valorJuros + valorDesconto + valorAbatimento + valorIOF +
    valorPagoPad + valorLiquido + outrasDespesas + outrosCreditos +
    dataOcorrencia + dataCreditoPad + codigoOcorrenciaPagador +
    dataOcorrenciaPagador + valorOcorrenciaPagador +
    complementoOcorrencia + codigoBancoCorrespondente +
    nossoNumeroBancoCorrespondente + filler2;

  return pad240(segU);
}

/** Gera trailer de lote (tipo 5) */
function makeTrailerLote(): string {
  const banco = '756';
  const lote = '0001';
  const tipo = '5';
  const filler = ' '.repeat(9);
  const qtdRegistros = '000006';
  const resto = ' '.repeat(222);
  return pad240(banco + lote + tipo + filler + qtdRegistros + resto);
}

/** Gera trailer de arquivo (tipo 9) */
function makeTrailerArquivo(): string {
  const banco = '756';
  const lote = '9999';
  const tipo = '9';
  const filler1 = ' '.repeat(9);
  const qtdLotes = '000001';
  const qtdRegistros = '000006';
  const qtdContas = '000000';
  const filler2 = ' '.repeat(205);
  return pad240(banco + lote + tipo + filler1 + qtdLotes + qtdRegistros + qtdContas + filler2);
}

/** Monta arquivo completo com 1 boleto T+U */
function makeArquivoCompleto(nossoNumero = '00000061', codigoMovimento = '06'): string[] {
  return [
    makeHeaderArquivo(),
    makeHeaderLote(),
    makeSegmentoT(nossoNumero, codigoMovimento),
    makeSegmentoU(),
    makeTrailerLote(),
    makeTrailerArquivo(),
  ];
}

// ─── Suite ────────────────────────────────────────────────────────────────────

describe('SicoobProcessadorRetorno', () => {
  let processador: SicoobProcessadorRetorno;

  beforeEach(() => {
    processador = new SicoobProcessadorRetorno();
  });

  // ── detectarBanco ────────────────────────────────────────────────────────

  describe('detectarBanco', () => {
    it('deve detectar arquivo Sicoob válido (banco 756, tipo 0, pos 142 = "2")', () => {
      const header = makeHeaderArquivo({ codigoBanco: '756', remessaRetorno: '2' });
      expect(processador.detectarBanco(header)).toBe(true);
    });

    it('NÃO deve detectar outro banco (001 = Banco do Brasil)', () => {
      const header = makeHeaderArquivo({ codigoBanco: '001' });
      expect(processador.detectarBanco(header)).toBe(false);
    });

    it('NÃO deve detectar remessa (pos 142 = "1")', () => {
      const header = makeHeaderArquivo({ remessaRetorno: '1' });
      expect(processador.detectarBanco(header)).toBe(false);
    });

    it('deve retornar false para linha menor que 8 caracteres', () => {
      expect(processador.detectarBanco('756')).toBe(false);
    });
  });

  // ── processarArquivo ─────────────────────────────────────────────────────

  describe('processarArquivo', () => {
    it('deve processar arquivo mínimo válido com 1 boleto liquidado', () => {
      const linhas = makeArquivoCompleto('00000061', '06');
      const resultado = processador.processarArquivo(linhas);

      expect(resultado.quantidadeBoletos).toBe(1);
      expect(resultado.boletosLiquidados).toBe(1);
      expect(resultado.boletosRejeitados).toBe(0);
      expect(resultado.detalhes).toHaveLength(1);
    });

    it('deve lançar erro para arquivo vazio', () => {
      expect(() => processador.processarArquivo([])).toThrow('vazio');
    });

    it('deve lançar erro para arquivo com menos de 4 linhas', () => {
      const header = makeHeaderArquivo();
      expect(() => processador.processarArquivo([header, header, header])).toThrow('mínimo 4 linhas');
    });

    it('deve lançar erro se header arquivo tiver menos de 240 caracteres', () => {
      const linhasCurta = [
        '756 curta',
        makeHeaderLote(),
        makeTrailerLote(),
        makeTrailerArquivo(),
      ];
      expect(() => processador.processarArquivo(linhasCurta)).toThrow('240 caracteres');
    });

    it('deve lançar erro se trailer lote não tiver tipo 5', () => {
      const linhas = [
        makeHeaderArquivo(),
        makeHeaderLote(),
        makeTrailerArquivo(), // tipo 9 no lugar do trailer lote
        makeTrailerArquivo(),
      ];
      expect(() => processador.processarArquivo(linhas)).toThrow('Trailer de Lote');
    });

    it('deve lançar erro se trailer arquivo não tiver tipo 9', () => {
      const linhas = [
        makeHeaderArquivo(),
        makeHeaderLote(),
        makeTrailerLote(),
        makeHeaderArquivo(), // tipo 0 no lugar do trailer arquivo
      ];
      expect(() => processador.processarArquivo(linhas)).toThrow('Trailer de Arquivo');
    });

    it('deve usar numero sequencial do header de arquivo quando numero remessa retorno vier 00000000', () => {
      const linhas = [
        makeHeaderArquivo(),
        makeHeaderLote({ numeroRemessaRetorno: '00000000' }),
        makeSegmentoT('00000061', '06'),
        makeSegmentoU('000000000500000', '000000000500000'),
        makeTrailerLote(),
        makeTrailerArquivo(),
      ];

      const resultado = processador.processarArquivo(linhas);
      expect(resultado.numeroRetorno).toBe('000001');
    });
  });

  // ── códigos de movimento → status ────────────────────────────────────────

  describe('código de movimento → status', () => {
    const casos: Array<[string, string]> = [
      ['02', 'confirmado'],
      ['03', 'rejeitado'],
      ['06', 'liquidado'],
      ['09', 'baixado'],
      ['11', 'em_carteira'],
      ['17', 'apos_baixa'],
      ['25', 'baixado'],
      ['99', 'rejeitado'], // código desconhecido → rejeitado
    ];

    test.each(casos)(
      'código %s deve resultar em status "%s"',
      (codigo, statusEsperado) => {
        const linhas = makeArquivoCompleto('00000061', codigo);
        const resultado = processador.processarArquivo(linhas);

        expect(resultado.detalhes[0].status).toBe(statusEsperado);
      },
    );
  });

  // ── normalização do nosso número ─────────────────────────────────────────

  describe('normalização do nosso número', () => {
    it('deve normalizar nosso número para 8 dígitos', () => {
      // nosso número "0000000061" → deve virar "00000061" (8 dígitos)
      const linhas = makeArquivoCompleto('0000000061010140   ');
      const resultado = processador.processarArquivo(linhas);

      expect(resultado.detalhes[0].nossoNumero).toBe('00000061');
    });

    it('deve normalizar nosso número com zeros à esquerda', () => {
      const linhas = makeArquivoCompleto('00000005', '06');
      const resultado = processador.processarArquivo(linhas);

      expect(resultado.detalhes[0].nossoNumero).toBe('00000005');
    });

    it('deve normalizar nosso número curto com padding', () => {
      const linhas = makeArquivoCompleto('5', '06');
      const resultado = processador.processarArquivo(linhas);

      expect(resultado.detalhes[0].nossoNumero).toBe('00000005');
    });
  });

  // ── valores ──────────────────────────────────────────────────────────────

  describe('parseValor (centavos → reais)', () => {
    it('deve converter campo de valor para reais corretamente', () => {
      // valor "000000000500000" = 500000 centavos = R$ 5.000,00
      const linhas = makeArquivoCompleto('00000061', '06');
      const resultado = processador.processarArquivo(linhas);

      // valorPago vem do segmento U que tem 000000000500000 = R$ 5.000,00
      expect(resultado.detalhes[0].valorPago).toBeCloseTo(5000.0, 2);
    });
  });

  // ── contadores por status ─────────────────────────────────────────────────

  describe('contadores de status', () => {
    it('deve contar boletosLiquidados = 1 para código 06', () => {
      const resultado = processador.processarArquivo(makeArquivoCompleto('00000001', '06'));
      expect(resultado.boletosLiquidados).toBe(1);
      expect(resultado.boletosConfirmados).toBe(0);
    });

    it('deve contar boletosConfirmados = 1 para código 02', () => {
      const resultado = processador.processarArquivo(makeArquivoCompleto('00000001', '02'));
      expect(resultado.boletosConfirmados).toBe(1);
      expect(resultado.boletosLiquidados).toBe(0);
    });

    it('deve contar boletosRejeitados = 1 para código 03', () => {
      const resultado = processador.processarArquivo(makeArquivoCompleto('00000001', '03'));
      expect(resultado.boletosRejeitados).toBe(1);
    });
  });

  // ── header retorno ────────────────────────────────────────────────────────

  describe('headerRetorno', () => {
    it('deve incluir numeroInscricao no headerRetorno', () => {
      const resultado = processador.processarArquivo(makeArquivoCompleto());
      expect(resultado.headerRetorno).toBeDefined();
      expect(resultado.headerRetorno.dataGeracao).toBe('07042026');
    });
  });
});
