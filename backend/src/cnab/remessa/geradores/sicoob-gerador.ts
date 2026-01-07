import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { BaseGeradorRemessa, DadosEmpresa } from './base-gerador.interface';
import { HeaderArquivo, HeaderLote, SegmentoP, SegmentoQ, TrailerLote, TrailerArquivo } from '../../models';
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
      filler1: this.formatarCampo('', 9),
      tipoInscricao: dadosEmpresa.tipoInscricao,
      numeroInscricao: this.formatarNumero(dadosEmpresa.numeroInscricao, 14),
      codigoTransmissao: this.formatarCampo(dadosEmpresa.codigoTransmissao, 20),
      filler2: this.formatarCampo('', 5),
      nomeEmpresa: this.formatarCampo(dadosEmpresa.nomeEmpresa, 13),
      nomeBanco: this.formatarCampo('SICOOB', 11),
      filler3: this.formatarCampo('', 11),
      codigoRemessaRetorno: '1', // 1 = Remessa
      dataGeracao: this.formatarData(dataHora),
      horaGeracao: this.formatarHora(),
      numeroSequencialArquivo: this.formatarNumero(numeroSequencial, 6),
      versaoLayout: '081',
      densidadeGravacao: '0',
      filler4: this.formatarCampo('', 12),
      reservadoBanco: this.formatarCampo('', 7),
      reservadoEmpresa: this.formatarCampo('', 6),
      filler5: this.formatarCampo('', 98),
    };
  }

  gerarHeaderLote(dadosEmpresa: DadosEmpresa, numeroLote: number, numeroRemessa: string): HeaderLote {
    const dataHora = new Date();
    
    return {
      codigoBanco: this.codigoBanco,
      loteServico: this.formatarNumero(numeroLote, 4),
      tipoRegistro: '1',
      tipoOperacao: 'R', // R = Remessa
      tipoServico: '01', // 01 = Cobrança
      filler1: this.formatarCampo('', 2),
      versaoLayoutLote: '040',
      filler2: this.formatarCampo('', 1),
      tipoInscricao: dadosEmpresa.tipoInscricao,
      numeroInscricao: this.formatarNumero(dadosEmpresa.numeroInscricao, 14),
      codigoTransmissao: this.formatarCampo(dadosEmpresa.codigoTransmissao, 20),
      filler3: this.formatarCampo('', 5),
      nomeEmpresa: this.formatarCampo(dadosEmpresa.nomeEmpresa, 13),
      mensagem1: this.formatarCampo('', 72), // 72 caracteres no total (posições 71-142)
      numeroRemessaRetorno: this.formatarCampo(numeroRemessa, 30),
      dataGravacao: this.formatarData(dataHora).slice(0, 4), // DDMM (5 caracteres, posições 173-177)
      dataCredito: this.formatarData(dataHora).slice(0, 6), // DDMMAA
      filler4: this.formatarCampo('', 8),
      filler5: this.formatarCampo('', 49),
    };
  }

  gerarSegmentoP(boleto: Boleto, numeroSequencial: number): SegmentoP {
    const nossoNumero = (boleto.nosso_numero || '').replace(/\D/g, '').padStart(20, '0').slice(0, 20);
    const carteira = this.configService.get<string>('SICOOB_CARTEIRA', '01');
    const contaCorrente = this.configService.get<string>('SICOOB_CONTA_CORRENTE', '000000000').replace(/\D/g, '').padStart(9, '0').slice(0, 9);
    
    return {
      codigoBanco: this.codigoBanco,
      loteServico: '0001',
      tipoRegistro: '3',
      numeroSequencialRegistro: this.formatarNumero(numeroSequencial, 5),
      codigoSegmento: 'P',
      filler1: this.formatarCampo('', 1),
      codigoMovimentoRemessa: '01', // 01 = Entrada de título
      agencia: this.formatarNumero('', 5), // Preencher com dados da empresa
      digitoAgencia: this.formatarCampo('', 1),
      numeroConta: this.formatarNumero(contaCorrente, 12),
      digitoConta: this.formatarCampo('', 1),
      digitoAgenciaConta: this.formatarCampo('', 1),
      nossoNumero: nossoNumero,
      codigoCarteira: '1', // 1 = Simples
      formaCadastramento: '1', // 1 = Com cadastramento
      tipoDocumento: '1', // 1 = Tradicional
      identificacaoEmissao: '2', // 2 = Cliente emite
      identificacaoEntrega: '1', // 1 = Entrega via correio
      numeroDocumento: this.formatarCampo(boleto.numero_boleto, 15),
      dataVencimento: this.formatarData(boleto.data_vencimento),
      valorTitulo: this.formatarValor(boleto.valor_parcela, 15),
      agenciaCobradora: this.formatarNumero('00000', 5),
      digitoAgenciaCobradora: this.formatarCampo('', 1),
      especieTitulo: '01', // 01 = Duplicata
      aceite: 'N', // N = Não aceito
      dataEmissao: this.formatarData(new Date()),
      codigoJurosMora: '1', // 1 = Valor por dia
      dataJurosMora: this.formatarData(boleto.data_vencimento),
      valorJurosMora: this.formatarValor(0, 15), // Sem juros por padrão
      codigoDesconto1: '0', // 0 = Sem desconto
      dataDesconto1: this.formatarData(new Date()),
      valorDesconto1: this.formatarValor(0, 15),
      valorIOF: this.formatarValor(0, 15),
      valorAbatimento: this.formatarValor(0, 15),
      identificacaoTituloEmpresa: this.formatarCampo(boleto.numero_boleto, 25),
      codigoProtesto: '3', // 3 = Não protestar
      numeroDiasProtesto: this.formatarNumero('0', 2),
      codigoBaixaDevolucao: '1', // 1 = Baixar
      numeroDiasBaixaDevolucao: this.formatarNumero('060', 3), // 60 dias
      codigoMoeda: '09', // 09 = Real
      numeroContratoOperacao: this.formatarCampo('', 11),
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
      tipoInscricaoSacado: tipoInscricao,
      numeroInscricaoSacado: this.formatarNumero(cpfLimpo, 14),
      nomeSacado: this.formatarCampo(cliente.nome_completo, 30),
      enderecoSacado: this.formatarCampo(cliente.endereco_completo || '', 5),
      complementoEndereco: this.formatarCampo(cliente.endereco_completo || '', 15),
      bairroSacado: this.formatarCampo(cliente.bairro || '', 15),
      cepSacado: this.formatarNumero(cepPartes[0], 5),
      sufixoCep: this.formatarNumero(cepPartes[1], 3),
      cidadeSacado: this.formatarCampo(cliente.cidade || '', 15),
      ufSacado: this.formatarCampo(cliente.uf || '', 2),
      tipoInscricaoSacador: '0', // 0 = Não informado
      numeroInscricaoSacador: this.formatarCampo('', 15),
      nomeSacador: this.formatarCampo('', 30),
      codigoBCDs: this.formatarCampo('', 5),
      identificadorCarencia: this.formatarCampo('', 10),
      filler2: this.formatarCampo('', 48),
    };
  }

  gerarTrailerLote(numeroLote: number, quantidadeRegistros: number, somaValores: number): TrailerLote {
    return {
      codigoBanco: this.codigoBanco,
      loteServico: this.formatarNumero(numeroLote, 4),
      tipoRegistro: '5',
      filler1: this.formatarCampo('', 9),
      quantidadeRegistrosLote: this.formatarNumero(quantidadeRegistros, 6),
      somaValoresTitulos: this.formatarValor(somaValores, 18),
      somaQuantidadesMoedas: this.formatarValor(0, 18),
      numeroAvisoDebito: this.formatarNumero('0', 6),
      filler2: this.formatarCampo('', 175),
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

  formatarLinha(registro: HeaderArquivo | HeaderLote | SegmentoP | SegmentoQ | TrailerLote | TrailerArquivo): string {
    let linha = '';

    if ('tipoRegistro' in registro && registro.tipoRegistro === '0') {
      // Header Arquivo
      const h = registro as HeaderArquivo;
      linha = h.codigoBanco + h.loteServico + h.tipoRegistro + h.filler1 + h.tipoInscricao +
        h.numeroInscricao + h.codigoTransmissao + h.filler2 + h.nomeEmpresa + h.nomeBanco +
        h.filler3 + h.codigoRemessaRetorno + h.dataGeracao + h.horaGeracao +
        h.numeroSequencialArquivo + h.versaoLayout + h.densidadeGravacao + h.filler4 +
        h.reservadoBanco + h.reservadoEmpresa + h.filler5;
    } else if ('tipoRegistro' in registro && registro.tipoRegistro === '1') {
      // Header Lote
      const h = registro as HeaderLote;
      linha = h.codigoBanco + h.loteServico + h.tipoRegistro + h.tipoOperacao + h.tipoServico +
        h.filler1 + h.versaoLayoutLote + h.filler2 + h.tipoInscricao + h.numeroInscricao +
        h.codigoTransmissao + h.filler3 + h.nomeEmpresa + h.mensagem1 +
        h.numeroRemessaRetorno + h.dataGravacao + h.dataCredito + h.filler4 + h.filler5;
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
      // Segmento Q
      const s = registro as SegmentoQ;
      linha = s.codigoBanco + s.loteServico + s.tipoRegistro + s.numeroSequencialRegistro +
        s.codigoSegmento + s.filler1 + s.codigoMovimentoRemessa + s.tipoInscricaoSacado +
        s.numeroInscricaoSacado + s.nomeSacado + s.enderecoSacado + s.complementoEndereco +
        s.bairroSacado + s.cepSacado + s.sufixoCep + s.cidadeSacado + s.ufSacado +
        s.tipoInscricaoSacador + s.numeroInscricaoSacador + s.nomeSacador + s.codigoBCDs +
        s.identificadorCarencia + s.filler2;
    } else if ('tipoRegistro' in registro && registro.tipoRegistro === '5') {
      // Trailer Lote
      const t = registro as TrailerLote;
      linha = t.codigoBanco + t.loteServico + t.tipoRegistro + t.filler1 +
        t.quantidadeRegistrosLote + t.somaValoresTitulos + t.somaQuantidadesMoedas +
        t.numeroAvisoDebito + t.filler2;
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

