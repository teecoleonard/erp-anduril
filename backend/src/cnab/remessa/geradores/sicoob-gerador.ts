import { Injectable, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { BaseGeradorRemessa, DadosEmpresa } from './base-gerador.interface';
import { HeaderArquivo, HeaderLote, SegmentoP, SegmentoQ, SegmentoR, SegmentoS, TrailerLote, TrailerArquivo } from '../../models';
import { Boleto } from '../../../boletos/boletos.service';
import { CadastroContratual } from '../../../clientes/cadastro-contratual.service';

/**
 * Gerador de remessa CNAB 240 para Sicoob
 * 
 * NOTA: Este é o único gerador implementado no momento.
 * A estrutura permite adicionar outros bancos criando novas classes
 * que implementam a interface BaseGeradorRemessa.
 * 
 * Para adicionar outro banco:
 * 1. Criar novo arquivo [banco]-gerador.ts
 * 2. Implementar interface BaseGeradorRemessa
 * 3. Registrar no factory de geradores (se necessário)
 */
@Injectable()
export class SicoobGeradorRemessa implements BaseGeradorRemessa {
  readonly codigoBanco = '756'; // Código do Sicoob
  readonly nomeBanco = 'Sicoob';

  constructor(private readonly configService: ConfigService) {}

  /**
   * Formata string para tamanho fixo (preenche ou corta)
   */
  private formatarCampo(valor: string | number, tamanho: number, alinhamento: 'left' | 'right' = 'left', preenchimento: string = ' '): string {
    const str = String(valor || '');
    if (str.length > tamanho) {
      return str.substring(0, tamanho);
    }
    if (alinhamento === 'right') {
      return str.padStart(tamanho, preenchimento);
    }
    return str.padEnd(tamanho, preenchimento);
  }

  /**
   * Formata número para tamanho fixo (preenche com zeros à esquerda)
   */
  private formatarNumero(valor: number | string, tamanho: number): string {
    return String(valor || 0).replace(/\D/g, '').padStart(tamanho, '0').slice(0, tamanho);
  }

  /**
   * Formata valor monetário (multiplica por 100 e preenche com zeros)
   */
  private formatarValor(valor: number, tamanho: number): string {
    const valorCentavos = Math.round(valor * 100);
    return String(valorCentavos).padStart(tamanho, '0').slice(0, tamanho);
  }

  /**
   * Formata data DDMMAAAA
   */
  private formatarData(data: string | Date): string {
    const date = typeof data === 'string' ? new Date(data) : data;
    const dia = String(date.getDate()).padStart(2, '0');
    const mes = String(date.getMonth() + 1).padStart(2, '0');
    const ano = String(date.getFullYear());
    return `${dia}${mes}${ano}`;
  }

  /**
   * Formata hora HHMMSS
   */
  private formatarHora(): string {
    const now = new Date();
    const hora = String(now.getHours()).padStart(2, '0');
    const minuto = String(now.getMinutes()).padStart(2, '0');
    const segundo = String(now.getSeconds()).padStart(2, '0');
    return `${hora}${minuto}${segundo}`;
  }

  /**
   * Remove formatação de CPF/CNPJ
   */
  private limparDocumento(documento: string): string {
    return documento.replace(/\D/g, '');
  }

  gerarHeaderArquivo(dadosEmpresa: DadosEmpresa, numeroSequencial: number): HeaderArquivo {
    const dataHora = new Date();
    
    return {
      codigoBanco: this.codigoBanco,
      loteServico: '0000',
      tipoRegistro: '0',
      filler1: this.formatarCampo('', 9), // Pos 9-17: CNAB
      tipoInscricao: dadosEmpresa.tipoInscricao, // Pos 18
      numeroInscricao: this.formatarNumero(dadosEmpresa.numeroInscricao, 14), // Pos 19-32
      codigoConvenio: this.formatarCampo('', 20), // Pos 33-52: Preencher com espaços em branco
      agencia: this.formatarNumero(dadosEmpresa.agencia || '', 5), // Pos 53-57: Prefixo da Cooperativa
      digitoAgencia: this.formatarCampo(dadosEmpresa.digitoAgencia || '', 1), // Pos 58: DV Prefixo
      contaCorrente: this.formatarNumero(dadosEmpresa.contaCorrente || '', 12), // Pos 59-70: Conta Corrente
      digitoConta: this.formatarCampo(dadosEmpresa.digitoConta || '', 1), // Pos 71: DV Conta
      digitoAgenciaConta: this.formatarNumero('0', 1), // Pos 72: DV Ag/Conta - Preencher com zero
      nomeEmpresa: this.formatarCampo(dadosEmpresa.nomeEmpresa, 30), // Pos 73-102: Nome da Empresa (30 bytes)
      nomeBanco: this.formatarCampo('SICOOB', 30), // Pos 103-132: Nome do Banco (30 bytes)
      filler2: this.formatarCampo('', 10), // Pos 133-142: CNAB
      codigoRemessaRetorno: '1', // Pos 143: 1 = Remessa
      dataGeracao: this.formatarData(dataHora), // Pos 144-151: DDMMAAAA (8 bytes)
      horaGeracao: this.formatarHora(), // Pos 152-157: HHMMSS (6 bytes)
      numeroSequencialArquivo: this.formatarNumero(numeroSequencial, 6), // Pos 158-163: NSA (6 bytes)
      versaoLayout: '081', // Pos 164-166: Versão do Layout (3 bytes)
      densidadeGravacao: '00000', // Pos 167-171: Densidade (5 bytes)
      reservadoBanco: this.formatarCampo('', 20), // Pos 172-191: Reservado Banco (20 bytes)
      reservadoEmpresa: this.formatarCampo('', 20), // Pos 192-211: Reservado Empresa (20 bytes)
      filler3: this.formatarCampo('', 29), // Pos 212-240: CNAB (29 bytes)
    };
  }

  gerarHeaderLote(dadosEmpresa: DadosEmpresa, numeroLote: number, numeroRemessa: string): HeaderLote {
    const dataHora = new Date();
    
    return {
      codigoBanco: this.codigoBanco,
      loteServico: this.formatarNumero(numeroLote, 4), // Pos 4-7
      tipoRegistro: '1', // Pos 8
      tipoOperacao: 'R', // Pos 9: R = Remessa
      tipoServico: '01', // Pos 10-11: 01 = Cobrança
      filler1: this.formatarCampo('', 2), // Pos 12-13: CNAB
      versaoLayoutLote: '040', // Pos 14-16
      filler2: this.formatarCampo('', 1), // Pos 17: CNAB
      tipoInscricao: dadosEmpresa.tipoInscricao, // Pos 18
      numeroInscricao: this.formatarNumero(dadosEmpresa.numeroInscricao, 15), // Pos 19-33 (15 bytes)
      codigoConvenio: this.formatarCampo('', 20), // Pos 34-53: Preencher com espaços em branco
      agencia: this.formatarNumero(dadosEmpresa.agencia || '', 5), // Pos 54-58: Prefixo da Cooperativa
      digitoAgencia: this.formatarCampo(dadosEmpresa.digitoAgencia || '', 1), // Pos 59: DV Prefixo
      contaCorrente: this.formatarNumero(dadosEmpresa.contaCorrente || '', 12), // Pos 60-71: Conta Corrente
      digitoConta: this.formatarCampo(dadosEmpresa.digitoConta || '', 1), // Pos 72: DV Conta
      digitoAgenciaConta: this.formatarCampo('', 1), // Pos 73: DV Ag/Conta - Preencher com espaço
      nomeEmpresa: this.formatarCampo(dadosEmpresa.nomeEmpresa, 30), // Pos 74-103: Nome da Empresa (30 bytes)
      mensagem1: this.formatarCampo('', 40), // Pos 104-143: Mensagem 1 (40 bytes)
      mensagem2: this.formatarCampo('', 40), // Pos 144-183: Mensagem 2 (40 bytes)
      numeroRemessaRetorno: this.formatarNumero(numeroRemessa.replace(/\D/g, '').slice(-8), 8), // Pos 184-191: Número Remessa (8 bytes)
      dataGravacao: this.formatarData(dataHora), // Pos 192-199: DDMMAAAA (8 bytes)
      dataCredito: '00000000', // Pos 200-207: Data do Crédito (8 bytes) - "00000000"
      filler3: this.formatarCampo('', 33), // Pos 208-240: CNAB (33 bytes)
    };
  }

  gerarSegmentoP(boleto: Boleto, numeroSequencial: number, dadosEmpresa: DadosEmpresa): SegmentoP {
    // IMPORTANTE: Nosso número deve já estar gerado (gerado no remessa.service.ts antes de chamar este método)
    if (!boleto.nosso_numero) {
      throw new BadRequestException(`Boleto ${boleto.id} não possui nosso número. O nosso número só é gerado quando o CNAB (remessa) é gerado.`);
    }
    const nossoNumero = boleto.nosso_numero.replace(/\D/g, '').padStart(20, '0').slice(0, 20);
    const contaCorrente = (dadosEmpresa.contaCorrente || '').replace(/\D/g, '').padStart(9, '0').slice(0, 9);
    
    return {
      codigoBanco: this.codigoBanco,
      loteServico: '0001',
      tipoRegistro: '3',
      numeroSequencialRegistro: this.formatarNumero(numeroSequencial, 5),
      codigoSegmento: 'P',
      filler1: this.formatarCampo('', 1),
      codigoMovimentoRemessa: '01', // 01 = Entrada de título
      agencia: this.formatarNumero(dadosEmpresa.agencia || '', 5),
      digitoAgencia: this.formatarCampo(dadosEmpresa.digitoAgencia || '', 1),
      numeroConta: this.formatarNumero(contaCorrente, 12),
      digitoConta: this.formatarCampo(dadosEmpresa.digitoConta || '', 1),
      digitoAgenciaConta: this.formatarCampo('', 1),
      nossoNumero: nossoNumero,
      codigoCarteira: '1', // 1 = Simples
      formaCadastramento: '0', // 0 conforme layout Sicoob
      tipoDocumento: this.formatarCampo('', 1), // Espaço em branco conforme layout Sicoob
      identificacaoEmissao: '2', // 2 = Cliente emite
      identificacaoEntrega: '1', // 1 = Entrega via correio
      numeroDocumento: this.formatarCampo(boleto.numero_boleto, 15),
      dataVencimento: this.formatarData(boleto.data_vencimento),
      valorTitulo: this.formatarValor(boleto.valor_parcela, 13), // 13 bytes conforme layout Sicoob
      agenciaCobradora: this.formatarNumero('00000', 5),
      digitoAgenciaCobradora: this.formatarCampo('', 1),
      especieTitulo: '01', // 01 = Duplicata
      aceite: 'N', // N = Não aceito
      dataEmissao: this.formatarData(new Date()),
      codigoJurosMora: '1', // 1 = Valor por dia
      dataJurosMora: this.formatarData(boleto.data_vencimento),
      valorJurosMora: this.formatarValor(0, 13), // 13 bytes conforme layout Sicoob
      codigoDesconto1: '0', // 0 = Sem desconto
      dataDesconto1: this.formatarData(new Date()),
      valorDesconto1: this.formatarValor(0, 13), // 13 bytes conforme layout Sicoob
      valorIOF: this.formatarValor(0, 13), // 13 bytes conforme layout Sicoob
      valorAbatimento: this.formatarValor(0, 13), // 13 bytes conforme layout Sicoob
      identificacaoTituloEmpresa: this.formatarCampo(boleto.numero_boleto, 25),
      codigoProtesto: '3', // 3 = Não protestar
      numeroDiasProtesto: this.formatarNumero('0', 2),
      codigoBaixaDevolucao: '0', // 0 conforme layout Sicoob
      numeroDiasBaixaDevolucao: this.formatarCampo('', 3), // Espaços em branco conforme layout Sicoob
      codigoMoeda: '09', // 09 = Real
      numeroContratoOperacao: this.formatarCampo('0000000000', 10), // 10 bytes conforme layout Sicoob
    };
  }

  gerarSegmentoQ(boleto: Boleto & { cliente?: CadastroContratual }, numeroSequencial: number): SegmentoQ {
    const cliente = boleto.cliente;
    if (!cliente) {
      throw new Error('Dados do cliente são obrigatórios para gerar segmento Q');
    }

    const cpfLimpo = this.limparDocumento(cliente.cpf_cnpj);
    const tipoInscricao = cpfLimpo.length === 11 ? '1' : '2';
    const cepLimpo = (cliente.cep || '').replace(/\D/g, '');
    const cepPartes = cepLimpo.length === 8 ? [cepLimpo.slice(0, 5), cepLimpo.slice(5)] : ['', ''];

    return {
      codigoBanco: this.codigoBanco,
      loteServico: '0001',
      tipoRegistro: '3',
      numeroSequencialRegistro: this.formatarNumero(numeroSequencial, 5),
      codigoSegmento: 'Q',
      filler1: this.formatarCampo('', 1),
      codigoMovimentoRemessa: '01', // 01 = Entrada de título
      tipoInscricaoSacado: tipoInscricao, // Pos 18
      numeroInscricaoSacado: this.formatarNumero(cpfLimpo, 15), // Pos 19-33 (15 bytes)
      nomeSacado: this.formatarCampo(cliente.nome_completo, 40), // Pos 34-73 (40 bytes)
      enderecoSacado: this.formatarCampo(cliente.endereco_completo || '', 40), // Pos 74-113 (40 bytes)
      bairroSacado: this.formatarCampo(cliente.bairro || '', 15), // Pos 114-128 (15 bytes)
      cepSacado: this.formatarNumero(cepPartes[0], 5), // Pos 129-133 (5 bytes)
      sufixoCep: this.formatarNumero(cepPartes[1], 3), // Pos 134-136 (3 bytes)
      cidadeSacado: this.formatarCampo(cliente.cidade || '', 15), // Pos 137-151 (15 bytes)
      ufSacado: this.formatarCampo(cliente.uf || '', 2), // Pos 152-153 (2 bytes)
      tipoInscricaoSacador: '0', // Pos 154: 0 = Não informado
      numeroInscricaoSacador: this.formatarCampo('', 15), // Pos 155-169 (15 bytes)
      nomeSacador: this.formatarCampo('', 40), // Pos 170-209 (40 bytes)
      codigoBancoCorrespondente: '000', // Pos 210-212: "000" se não usar banco correspondente
      nossoNumeroBancoCorrespondente: this.formatarCampo('000', 20), // Pos 213-232: "000" alinhado à esquerda
      filler2: this.formatarCampo('', 8), // Pos 233-240: CNAB (8 bytes)
    };
  }

  gerarSegmentoR(boleto: Boleto, numeroSequencial: number): SegmentoR {
    return {
      codigoBanco: this.codigoBanco,
      loteServico: '0001',
      tipoRegistro: '3',
      numeroSequencialRegistro: this.formatarNumero(numeroSequencial, 5),
      codigoSegmento: 'R',
      filler1: this.formatarCampo('', 1),
      codigoMovimentoRemessa: '01', // 01 = Entrada de título
      codigoDesconto2: '0', // 0 = Não Conceder desconto
      dataDesconto2: '00000000', // DDMMAAAA
      valorDesconto2: this.formatarValor(0, 13), // 13 bytes com 2 decimais conforme layout Sicoob
      codigoDesconto3: '0', // 0 = Não Conceder desconto
      dataDesconto3: '00000000', // DDMMAAAA
      valorDesconto3: '0000000000000', // 13 bytes conforme layout Sicoob
      codigoMulta: '0', // 0 = Isento
      dataMulta: this.formatarData(boleto.data_vencimento), // DDMMAAAA - Data de Vencimento
      valorMulta: this.formatarValor(0, 13), // 13 bytes com 2 decimais conforme layout Sicoob
      informacaoPagador: this.formatarCampo('', 10), // 10 bytes - Preencher com espaços
      mensagem3: this.formatarCampo('', 40), // 40 bytes - Mensagem 3
      mensagem4: this.formatarCampo('', 40), // 40 bytes - Mensagem 4
      filler2: this.formatarCampo('', 20), // 20 bytes - CNAB
      codigoOcorrenciaPagador: '00000000', // 8 bytes
      codigoBancoDebito: '000', // 3 bytes
      codigoAgenciaDebito: '00000', // 5 bytes
      digitoAgenciaDebito: this.formatarCampo('', 1), // 1 byte - Espaço
      contaCorrenteDebito: '000000000000', // 12 bytes
      digitoContaDebito: this.formatarCampo('', 1), // 1 byte - Espaço
      digitoAgenciaContaDebito: this.formatarCampo('', 1), // 1 byte - Espaço
      avisoDebitoAutomatico: '0', // 1 byte
      filler3: this.formatarCampo('', 9), // 9 bytes - CNAB
    };
  }

  gerarSegmentoS(boleto: Boleto, numeroSequencial: number): SegmentoS {
    return {
      codigoBanco: this.codigoBanco,
      loteServico: '0001',
      tipoRegistro: '3',
      numeroSequencialRegistro: this.formatarNumero(numeroSequencial, 5),
      codigoSegmento: 'S',
      filler1: this.formatarCampo('', 1),
      codigoMovimentoRemessa: '01', // 01 = Entrada de título
      tipoImpressao: '3', // 3 = Corpo de Instruções da Ficha de Compensação
      mensagem5: this.formatarCampo('', 40), // 40 bytes - Mensagem 5
      mensagem6: this.formatarCampo('', 40), // 40 bytes - Mensagem 6
      mensagem7: this.formatarCampo('', 40), // 40 bytes - Mensagem 7
      mensagem8: this.formatarCampo('', 40), // 40 bytes - Mensagem 8
      mensagem9: this.formatarCampo('', 40), // 40 bytes - Mensagem 9
      filler2: this.formatarCampo('', 22), // 22 bytes - CNAB
    };
  }

  gerarTrailerLote(numeroLote: number, quantidadeRegistros: number, somaValores: number, quantidadeTitulos: number): TrailerLote {
    // Para cobrança simples (único tipo implementado no momento)
    return {
      codigoBanco: this.codigoBanco,
      loteServico: this.formatarNumero(numeroLote, 4), // Pos 4-7
      tipoRegistro: '5', // Pos 8
      filler1: this.formatarCampo('', 9), // Pos 9-17: CNAB
      quantidadeRegistrosLote: this.formatarNumero(quantidadeRegistros, 6), // Pos 18-23
      quantidadeTitulosCobrancaSimples: this.formatarNumero(quantidadeTitulos, 6), // Pos 24-29
      valorTotalTitulosCarteiraSimples: this.formatarValor(somaValores, 15), // Pos 30-46 (15 bytes com 2 decimais)
      quantidadeTitulosCobrancaVinculada: this.formatarNumero('0', 6), // Pos 47-52: Não utilizado
      valorTotalTitulosCarteiraVinculada: this.formatarValor(0, 15), // Pos 53-69: Não utilizado
      quantidadeTitulosCobrancaCaucionada: this.formatarNumero('0', 6), // Pos 70-75: Não utilizado
      valorTotalTitulosCarteiraCaucionada: this.formatarValor(0, 15), // Pos 76-92: Não utilizado
      quantidadeTitulosCobrancaDescontada: this.formatarNumero('0', 6), // Pos 93-98: Não utilizado
      valorTotalTitulosCarteiraDescontada: this.formatarValor(0, 15), // Pos 99-115: Não utilizado
      numeroAvisoLancamento: this.formatarCampo('', 8), // Pos 116-123: Espaços em branco
      filler2: this.formatarCampo('', 117), // Pos 124-240: CNAB (117 bytes)
    };
  }

  gerarTrailerArquivo(quantidadeLotes: number, quantidadeRegistros: number): TrailerArquivo {
    return {
      codigoBanco: this.codigoBanco,
      loteServico: '9999',
      tipoRegistro: '9',
      filler1: this.formatarCampo('', 9),
      quantidadeLotesArquivo: this.formatarNumero(quantidadeLotes, 6),
      quantidadeRegistrosArquivo: this.formatarNumero(quantidadeRegistros, 6),
      quantidadeContasConcil: this.formatarNumero('0', 6),
      filler2: this.formatarCampo('', 205),
    };
  }

  formatarLinha(registro: HeaderArquivo | HeaderLote | SegmentoP | SegmentoQ | SegmentoR | SegmentoS | TrailerLote | TrailerArquivo): string {
    let linha = '';

    if ('tipoRegistro' in registro && registro.tipoRegistro === '0') {
      // Header Arquivo - Layout Sicoob
      const h = registro as HeaderArquivo;
      linha = h.codigoBanco + h.loteServico + h.tipoRegistro + h.filler1 + h.tipoInscricao +
        h.numeroInscricao + h.codigoConvenio + h.agencia + h.digitoAgencia +
        h.contaCorrente + h.digitoConta + h.digitoAgenciaConta + h.nomeEmpresa + h.nomeBanco +
        h.filler2 + h.codigoRemessaRetorno + h.dataGeracao + h.horaGeracao +
        h.numeroSequencialArquivo + h.versaoLayout + h.densidadeGravacao +
        h.reservadoBanco + h.reservadoEmpresa + h.filler3;
    } else if ('tipoRegistro' in registro && registro.tipoRegistro === '1') {
      // Header Lote - Layout Sicoob
      const h = registro as HeaderLote;
      linha = h.codigoBanco + h.loteServico + h.tipoRegistro + h.tipoOperacao + h.tipoServico +
        h.filler1 + h.versaoLayoutLote + h.filler2 + h.tipoInscricao + h.numeroInscricao +
        h.codigoConvenio + h.agencia + h.digitoAgencia + h.contaCorrente + h.digitoConta +
        h.digitoAgenciaConta + h.nomeEmpresa + h.mensagem1 + h.mensagem2 +
        h.numeroRemessaRetorno + h.dataGravacao + h.dataCredito + h.filler3;
    } else if ('codigoSegmento' in registro && registro.codigoSegmento === 'P') {
      // Segmento P
      const s = registro as SegmentoP;
      linha = s.codigoBanco + s.loteServico + s.tipoRegistro + s.numeroSequencialRegistro +
        s.codigoSegmento + s.filler1 + s.codigoMovimentoRemessa + s.agencia + s.digitoAgencia +
        s.numeroConta + s.digitoConta + s.digitoAgenciaConta + s.nossoNumero + s.codigoCarteira +
        s.formaCadastramento + s.tipoDocumento + s.identificacaoEmissao + s.identificacaoEntrega +
        s.numeroDocumento + s.dataVencimento + s.valorTitulo + s.agenciaCobradora +
        s.digitoAgenciaCobradora + s.especieTitulo + s.aceite + s.dataEmissao +
        s.codigoJurosMora + s.dataJurosMora + s.valorJurosMora + s.codigoDesconto1 +
        s.dataDesconto1 + s.valorDesconto1 + s.valorIOF + s.valorAbatimento +
        s.identificacaoTituloEmpresa + s.codigoProtesto + s.numeroDiasProtesto +
        s.codigoBaixaDevolucao + s.numeroDiasBaixaDevolucao + s.codigoMoeda +
        s.numeroContratoOperacao;
    } else if ('codigoSegmento' in registro && registro.codigoSegmento === 'Q') {
      // Segmento Q - Layout Sicoob
      const s = registro as SegmentoQ;
      linha = s.codigoBanco + s.loteServico + s.tipoRegistro + s.numeroSequencialRegistro +
        s.codigoSegmento + s.filler1 + s.codigoMovimentoRemessa + s.tipoInscricaoSacado +
        s.numeroInscricaoSacado + s.nomeSacado + s.enderecoSacado + s.bairroSacado +
        s.cepSacado + s.sufixoCep + s.cidadeSacado + s.ufSacado +
        s.tipoInscricaoSacador + s.numeroInscricaoSacador + s.nomeSacador +
        s.codigoBancoCorrespondente + s.nossoNumeroBancoCorrespondente + s.filler2;
    } else if ('codigoSegmento' in registro && registro.codigoSegmento === 'R') {
      // Segmento R - Layout Sicoob
      const s = registro as SegmentoR;
      linha = s.codigoBanco + s.loteServico + s.tipoRegistro + s.numeroSequencialRegistro +
        s.codigoSegmento + s.filler1 + s.codigoMovimentoRemessa + s.codigoDesconto2 +
        s.dataDesconto2 + s.valorDesconto2 + s.codigoDesconto3 + s.dataDesconto3 +
        s.valorDesconto3 + s.codigoMulta + s.dataMulta + s.valorMulta +
        s.informacaoPagador + s.mensagem3 + s.mensagem4 + s.filler2 +
        s.codigoOcorrenciaPagador + s.codigoBancoDebito + s.codigoAgenciaDebito +
        s.digitoAgenciaDebito + s.contaCorrenteDebito + s.digitoContaDebito +
        s.digitoAgenciaContaDebito + s.avisoDebitoAutomatico + s.filler3;
    } else if ('codigoSegmento' in registro && registro.codigoSegmento === 'S') {
      // Segmento S - Layout Sicoob
      const s = registro as SegmentoS;
      linha = s.codigoBanco + s.loteServico + s.tipoRegistro + s.numeroSequencialRegistro +
        s.codigoSegmento + s.filler1 + s.codigoMovimentoRemessa + s.tipoImpressao +
        s.mensagem5 + s.mensagem6 + s.mensagem7 + s.mensagem8 + s.mensagem9 + s.filler2;
    } else if ('tipoRegistro' in registro && registro.tipoRegistro === '5') {
      // Trailer Lote - Layout Sicoob
      const t = registro as TrailerLote;
      linha = t.codigoBanco + t.loteServico + t.tipoRegistro + t.filler1 +
        t.quantidadeRegistrosLote + t.quantidadeTitulosCobrancaSimples +
        t.valorTotalTitulosCarteiraSimples + t.quantidadeTitulosCobrancaVinculada +
        t.valorTotalTitulosCarteiraVinculada + t.quantidadeTitulosCobrancaCaucionada +
        t.valorTotalTitulosCarteiraCaucionada + t.quantidadeTitulosCobrancaDescontada +
        t.valorTotalTitulosCarteiraDescontada + t.numeroAvisoLancamento + t.filler2;
    } else if ('tipoRegistro' in registro && registro.tipoRegistro === '9') {
      // Trailer Arquivo
      const t = registro as TrailerArquivo;
      linha = t.codigoBanco + t.loteServico + t.tipoRegistro + t.filler1 +
        t.quantidadeLotesArquivo + t.quantidadeRegistrosArquivo + t.quantidadeContasConcil +
        t.filler2;
    }

    // Garantir que a linha tem exatamente 240 caracteres
    return linha.padEnd(240, ' ').slice(0, 240);
  }
}

