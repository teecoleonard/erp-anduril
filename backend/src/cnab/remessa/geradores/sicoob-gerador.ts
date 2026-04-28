import { Injectable, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { BaseGeradorRemessa, BoletoRemessa, DadosEmpresa } from './base-gerador.interface';
import { HeaderArquivo, HeaderLote, SegmentoP, SegmentoQ, SegmentoR, SegmentoS, TrailerLote, TrailerArquivo } from '../../models';
import type { Boleto } from '../../../boletos/boletos.service';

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
   * Normaliza campo CNAB para ASCII seguro.
   * Remove diacríticos e troca caracteres fora da faixa ASCII imprimível por espaço.
   */
  private normalizeCnabField(valor: string): string {
    const semAcentos = valor.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    return semAcentos.replace(/[^\x20-\x7E]/g, ' ');
  }

  /**
   * Formata string para tamanho fixo (preenche ou corta)
   */
  private formatarCampo(valor: string | number, tamanho: number, alinhamento: 'left' | 'right' = 'left', preenchimento: string = ' '): string {
    const str = this.normalizeCnabField(String(valor || ''));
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
  /**
   * Formata valor numérico (em centavos)
   * IMPORTANTE: Retorna string numérica pura (sem espaços ou caracteres não numéricos)
   */
  private formatarValor(valor: number, tamanho: number): string {
    const valorCentavos = Math.round(valor * 100);
    const valorFormatado = String(valorCentavos).padStart(tamanho, '0').slice(0, tamanho);
    // Garantir que é numérico puro (sem espaços)
    return valorFormatado.replace(/\D/g, '').padStart(tamanho, '0').slice(0, tamanho);
  }

  /**
   * Formata data DDMMAAAA
   * IMPORTANTE: Se a data for inválida ou não fornecida, retorna '00000000'
   */
  private formatarData(data: string | Date | null | undefined): string {
    // Verificar se data é null, undefined ou string vazia
    if (!data || (typeof data === 'string' && data.trim() === '')) {
      return '00000000';
    }
    try {
      let date: Date;
      if (typeof data === 'string') {
        // Se for string no formato YYYY-MM-DD, parsear manualmente para evitar problemas de timezone
        const match = data.match(/^(\d{4})-(\d{2})-(\d{2})/);
        if (match) {
          const [, ano, mes, dia] = match;
          date = new Date(parseInt(ano), parseInt(mes) - 1, parseInt(dia));
        } else {
          date = new Date(data);
        }
      } else {
        date = data;
      }
      
      // Verificar se a data é válida
      if (!date || isNaN(date.getTime())) {
        return '00000000';
      }
      
      const dia = String(date.getDate()).padStart(2, '0');
      const mes = String(date.getMonth() + 1).padStart(2, '0');
      const ano = String(date.getFullYear());
      const dataFormatada = `${dia}${mes}${ano}`;
      
      // Validar se a data formatada tem exatamente 8 dígitos e é válida
      const diaNum = parseInt(dia);
      const mesNum = parseInt(mes);
      const anoNum = parseInt(ano);
      if (dataFormatada.length !== 8 || 
          dataFormatada.includes('NaN') || 
          isNaN(diaNum) || isNaN(mesNum) || isNaN(anoNum) ||
          diaNum < 1 || diaNum > 31 || 
          mesNum < 1 || mesNum > 12 ||
          anoNum < 1900 || anoNum > 2100) {
        return '00000000';
      }
      return dataFormatada;
    } catch (error) {
      return '00000000';
    }
  }

  private adicionarDias(data: string | Date | null | undefined, dias: number): Date | null {
    if (!data || (typeof data === 'string' && data.trim() === '')) {
      return null;
    }

    try {
      let date: Date;
      if (typeof data === 'string') {
        const match = data.match(/^(\d{4})-(\d{2})-(\d{2})/);
        if (match) {
          const [, ano, mes, dia] = match;
          date = new Date(parseInt(ano), parseInt(mes) - 1, parseInt(dia));
        } else {
          date = new Date(data);
        }
      } else {
        date = new Date(data);
      }

      if (!date || isNaN(date.getTime())) {
        return null;
      }

      date.setDate(date.getDate() + dias);
      return date;
    } catch (error) {
      return null;
    }
  }

  /**
   * Formata data para texto de mensagem no boleto (DD/MM/AAAA).
   * Nao usar em campos posicionais de data do CNAB.
   */
  private formatarDataMensagem(data: string | Date | null | undefined): string {
    const dataCnab = this.formatarData(data);
    if (dataCnab === '00000000') {
      return '';
    }

    return `${dataCnab.slice(0, 2)}/${dataCnab.slice(2, 4)}/${dataCnab.slice(4, 8)}`;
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

  /**
   * Formata código da cooperativa para 5 dígitos conforme especificação Sicoob
   * IMPORTANTE: Preenche SEMPRE com zeros à esquerda, NUNCA à direita
   * Exemplos:
   *   - 3042 -> 03042 (preenche à esquerda)
   *   - 1 -> 00001 (preenche à esquerda)
   *   - 03042 -> 03042 (já tem 5 dígitos)
   *   - 003042 -> 03042 (corta para 5)
   */
  private formatarCooperativa(codigoCooperativa: string | undefined): string {
    const cooperativaRaw = (codigoCooperativa || '0001').replace(/\D/g, '');
    
    // Preenche à esquerda com zeros até ter 5 dígitos, depois corta para 5
    return cooperativaRaw.padStart(5, '0').slice(0, 5);
  }

  gerarHeaderArquivo(dadosEmpresa: DadosEmpresa, numeroSequencial: number): HeaderArquivo {
    const dataHora = new Date();
    
    // Validação: CNPJ/CPF não pode estar vazio
    if (!dadosEmpresa.numeroInscricao || dadosEmpresa.numeroInscricao.trim() === '') {
      throw new BadRequestException('Número de inscrição (CNPJ/CPF) da empresa não pode estar vazio');
    }
    
    // IMPORTANTE: Conta corrente deve ter exatamente 12 dígitos (posições 59-70)
    // Remove caracteres não numéricos, limita a 12 dígitos e preenche com zeros à esquerda
    // IMPORTANTE: NÃO incluir o dígito verificador na conta corrente
    const contaCorrenteLimpa = (dadosEmpresa.contaCorrente || '').replace(/\D/g, '');
    const contaCorrente = contaCorrenteLimpa.slice(0, 12).padStart(12, '0');
    
    // IMPORTANTE: Posições 53-57 devem conter o "Prefixo da Cooperativa" (5 dígitos)
    // Usar APENAS codigoCooperativa (já vem do banco ou .env como fallback no remessa.service.ts)
    // NÃO usar agencia como fallback - são campos diferentes
    const cooperativa = this.formatarCooperativa(dadosEmpresa.codigoCooperativa);
    
    // IMPORTANTE: Pos 19-32 - Número de inscrição (14 dígitos para CNPJ, 11 para CPF)
    // Remove formatação, limita ao tamanho correto e preenche com zeros à esquerda
    const numeroInscricaoLimpo = dadosEmpresa.numeroInscricao.replace(/\D/g, '');
    const numeroInscricao = numeroInscricaoLimpo.padStart(14, '0').slice(0, 14);
    
    return {
      codigoBanco: this.codigoBanco,
      loteServico: '0000',
      tipoRegistro: '0',
      filler1: this.formatarCampo('', 9), // Pos 9-17: CNAB
      tipoInscricao: dadosEmpresa.tipoInscricao, // Pos 18
      numeroInscricao: numeroInscricao, // Pos 19-32: CNPJ/CPF (14 dígitos)
      codigoConvenio: this.formatarCampo('', 20), // Pos 33-52: Preencher com espaços em branco
      agencia: cooperativa, // Pos 53-57: Prefixo da Cooperativa (5 dígitos)
      digitoAgencia: this.formatarCampo(dadosEmpresa.digitoAgencia || '', 1), // Pos 58: DV Prefixo
      contaCorrente: contaCorrente, // Pos 59-70: Conta Corrente (12 dígitos)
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
    
    // Validação: CNPJ/CPF não pode estar vazio
    if (!dadosEmpresa.numeroInscricao || dadosEmpresa.numeroInscricao.trim() === '') {
      throw new BadRequestException('Número de inscrição (CNPJ/CPF) da empresa não pode estar vazio');
    }
    
    // IMPORTANTE: Conta corrente deve ter exatamente 12 dígitos (posições 60-71)
    // Remove caracteres não numéricos, limita a 12 dígitos e preenche com zeros à esquerda
    // IMPORTANTE: NÃO incluir o dígito verificador na conta corrente
    const contaCorrenteLimpa = (dadosEmpresa.contaCorrente || '').replace(/\D/g, '');
    const contaCorrente = contaCorrenteLimpa.slice(0, 12).padStart(12, '0');
    
    // IMPORTANTE: Posições 54-58 devem conter o "Prefixo da Cooperativa" (5 dígitos)
    // Usar APENAS codigoCooperativa (já vem do banco ou .env como fallback no remessa.service.ts)
    // NÃO usar agencia como fallback - são campos diferentes
    const cooperativa = this.formatarCooperativa(dadosEmpresa.codigoCooperativa);
    
    // IMPORTANTE: Pos 19-33 - Número de inscrição (15 dígitos - CNPJ com zero à esquerda ou CPF)
    // Remove formatação, limita a 15 dígitos e preenche com zeros à esquerda
    const numeroInscricaoLimpo = dadosEmpresa.numeroInscricao.replace(/\D/g, '');
    const numeroInscricao = numeroInscricaoLimpo.padStart(15, '0').slice(0, 15);
    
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
      numeroInscricao: numeroInscricao, // Pos 19-33: CNPJ/CPF (15 dígitos)
      codigoConvenio: this.formatarCampo('', 20), // Pos 34-53: Preencher com espaços em branco
      agencia: cooperativa, // Pos 54-58: Prefixo da Cooperativa (5 dígitos)
      digitoAgencia: this.formatarCampo(dadosEmpresa.digitoAgencia || '', 1), // Pos 59: DV Prefixo
      contaCorrente: contaCorrente, // Pos 60-71: Conta Corrente (12 dígitos)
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
    const dataVencimentoMaisUmDia = this.adicionarDias(boleto.data_vencimento, 1);
    // IMPORTANTE: Nosso número deve já estar gerado (gerado no remessa.service.ts antes de chamar este método)
    if (!boleto.nosso_numero) {
      throw new BadRequestException(`Boleto ${boleto.id} não possui nosso número. O nosso número só é gerado quando o CNAB (remessa) é gerado.`);
    }
    
    // Formatar campo "Nosso Número" conforme especificação Sicoob (SEQ 13.3P, Posições 38-57, 20 caracteres)
    // Estrutura: NumTitulo(10) + Parcela(2) + Modalidade(2) + TipoFormulario(1) + Brancos(5)
    // Se Beneficiário Emite (identificacaoEmissao = '2'):
    // - NumTitulo: nosso número gerado (8 dígitos) + 2 zeros à esquerda = 10 posições
    // - Parcela: número da parcela formatado como "01" se não houver ou parcela única
    // - Modalidade: código da modalidade (2 dígitos)
    // - Tipo Formulário: "4" = A4 sem envelopamento (padrão)
    // - 5 espaços em branco
    const nossoNumeroGerado = boleto.nosso_numero.replace(/\D/g, '').padStart(8, '0').slice(0, 8); // 8 dígitos
    const numTitulo = nossoNumeroGerado.padStart(10, '0').slice(0, 10); // 10 posições (8 dígitos + 2 zeros à esquerda)
    const parcela = boleto.parcela ? this.formatarNumero(boleto.parcela, 2) : '01'; // 2 posições ("01" se parcela única)
    const modalidade = (dadosEmpresa.modalidade || '01').padStart(2, '0').slice(0, 2); // 2 posições
    const tipoFormulario = '4'; // 1 posição: "4" = A4 sem envelopamento
    const brancos = this.formatarCampo('', 5); // 5 espaços em branco
    const nossoNumero = `${numTitulo}${parcela}${modalidade}${tipoFormulario}${brancos}`; // Total: 20 caracteres
    
    // IMPORTANTE: Conta corrente deve ter exatamente 12 dígitos (posições 24-35 do Segmento P)
    // Remove caracteres não numéricos, limita a 12 dígitos e preenche com zeros à esquerda
    // IMPORTANTE: NÃO incluir o dígito verificador na conta corrente
    const contaCorrenteLimpa = (dadosEmpresa.contaCorrente || '').replace(/\D/g, '');
    const contaCorrente = contaCorrenteLimpa.slice(0, 12).padStart(12, '0');
    
    // IMPORTANTE: Posições 18-22 devem conter o "Prefixo da Cooperativa" (5 dígitos)
    // Usar APENAS codigoCooperativa (já vem do banco ou .env como fallback no remessa.service.ts)
    // NÃO usar agencia como fallback - são campos diferentes
    const cooperativa = this.formatarCooperativa(dadosEmpresa.codigoCooperativa);
    
    return {
      codigoBanco: this.codigoBanco,
      loteServico: '0001',
      tipoRegistro: '3',
      numeroSequencialRegistro: this.formatarNumero(numeroSequencial, 5),
      codigoSegmento: 'P',
      filler1: this.formatarCampo('', 1),
      codigoMovimentoRemessa: '01', // 01 = Entrada de título
      agencia: cooperativa, // Pos 18-22: Prefixo da Cooperativa (5 dígitos)
      digitoAgencia: this.formatarCampo(dadosEmpresa.digitoAgencia || '', 1), // Pos 23: DV Prefixo
      numeroConta: contaCorrente, // Pos 24-35: Conta Corrente (12 dígitos)
      digitoConta: this.formatarCampo(dadosEmpresa.digitoConta || '', 1),
      digitoAgenciaConta: this.formatarCampo('', 1),
      nossoNumero: nossoNumero,
      codigoCarteira: (() => {
        // Usar carteira do banco se disponível e válida ('1', '2' ou '3'), senão usar '1' como padrão
        const carteiraLimpa = (dadosEmpresa.carteira || '').replace(/\D/g, '').slice(0, 1);
        return (carteiraLimpa === '1' || carteiraLimpa === '2' || carteiraLimpa === '3') ? carteiraLimpa : '1';
      })(), // 1 = Simples (usar dadosEmpresa.carteira se disponível e válida, senão '1')
      formaCadastramento: '0', // 0 conforme layout Sicoob
      tipoDocumento: this.formatarCampo('', 1), // Espaço em branco conforme layout Sicoob
      identificacaoEmissao: '2', // 2 = Cliente emite
      identificacaoEntrega: '2', // 2 = Beneficiário Distribui (conforme especificação SEQ 18.3P)
      numeroDocumento: this.formatarCampo(boleto.numero_boleto, 15),
      dataVencimento: this.formatarData(boleto.data_vencimento),
      valorTitulo: this.formatarValor(boleto.valor_parcela, 15), // Pos 86-100: 15 bytes conforme validador Sicoob (especificação indica 13 bytes de dados, mas validador exige 15 bytes nas posições)
      agenciaCobradora: '00000', // Pos 101-105: Numérico 5 dígitos - "00000" (sem espaços)
      digitoAgenciaCobradora: this.formatarCampo('', 1), // Pos 106: Espaço em branco conforme validador Sicoob
      especieTitulo: '02', // Pos 107-108: Numérico 2 dígitos - "02" = Duplicata Mercantil (não "01" que pode estar sendo interpretado como "N1")
      aceite: 'N', // Pos 109: N = Não aceito
      dataEmissao: this.formatarData(boleto.created_at || new Date()), // Pos 110-117: DDMMAAAA (usa created_at como data de emissão)
      codigoJurosMora: '1', // Pos 118: '0' = Isento conforme validador Sicoob (aceita apenas '0', '1' ou '2')
      dataJurosMora: this.formatarData(dataVencimentoMaisUmDia), // Pos 119-126: Quando código é '0' (Isento), não deve informar data conforme validador Sicoob
      valorJurosMora: this.formatarValor(boleto.valor_parcela * 0.03 / 100, 15), // Pos 127-141: 15 bytes conforme validador Sicoob (especificação indica 13 bytes de dados, mas validador exige 15 bytes nas posições)
      codigoDesconto1: '0', // Pos 142: 0 = Sem desconto
      dataDesconto1: '00000000', // Pos 143-150: DDMMAAAA ou 00000000 (não usar data atual se não houver desconto)
      valorDesconto1: this.formatarValor(0, 15), // Pos 151-165: 15 bytes conforme validador Sicoob (especificação indica 13 bytes de dados, mas validador exige 15 bytes nas posições)
      valorIOF: this.formatarValor(0, 15), // Pos 166-180: 15 bytes conforme validador Sicoob (especificação indica 13 bytes de dados, mas validador exige 15 bytes nas posições)
      valorAbatimento: this.formatarValor(0, 15), // Pos 181-195: 15 bytes NUMÉRICO conforme validador Sicoob (especificação indica 13 bytes de dados, mas validador exige 15 bytes nas posições)
      identificacaoTituloEmpresa: this.formatarCampo(boleto.numero_boleto || '', 25), // Pos 196-220: 25 bytes alfanumérico
      codigoProtesto: '3', // Pos 221: 3 = Não protestar
      numeroDiasProtesto: '00', // Pos 222-223: Numérico 2 dígitos - "00" (não "0")
      codigoBaixaDevolucao: '0', // Pos 224: 0 conforme layout Sicoob
      numeroDiasBaixaDevolucao: this.formatarCampo('', 3), // Pos 225-227: Espaços em branco conforme layout Sicoob
      codigoMoeda: '09', // Pos 228-229: 09 = Real
      numeroContratoOperacao: boleto.contrato_id 
        ? this.formatarNumero(String(boleto.contrato_id).replace(/\D/g, ''), 10) 
        : '0000000000', // Pos 230-239: Numérico 10 dígitos (não alfanumérico, não pode ser vazio)
    };
  }

  gerarSegmentoQ(boleto: BoletoRemessa, numeroSequencial: number): SegmentoQ {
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
      tipoInscricaoSacador: '0', // Pos 154: '0' = Não informado
      numeroInscricaoSacador: this.formatarNumero('0', 15), // Pos 155-169: Numérico 15 dígitos (preencher com zeros, não espaços)
      nomeSacador: this.formatarCampo('', 40), // Pos 170-209: 40 bytes - Espaços em branco
      codigoBancoCorrespondente: '000', // Pos 210-212: "000" se não usar banco correspondente
      nossoNumeroBancoCorrespondente: this.formatarCampo('', 20), // Pos 213-232: 20 bytes - Espaços em branco (não "000")
      filler2: this.formatarCampo('', 8), // Pos 233-240: CNAB (8 bytes)
    };
  }

  gerarSegmentoR(boleto: BoletoRemessa, numeroSequencial: number): SegmentoR {
    const dataVencimentoMaisUmDia = this.adicionarDias(boleto.data_vencimento, 1);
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
      valorDesconto2: this.formatarValor(0, 15), // Pos 27-41: 15 bytes conforme validador Sicoob (especificação indica 13 bytes de dados, mas validador exige 15 bytes nas posições)
      codigoDesconto3: '0', // 0 = Não Conceder desconto
      dataDesconto3: '00000000', // DDMMAAAA
      valorDesconto3: this.formatarValor(0, 15), // Pos 51-65: 15 bytes conforme validador Sicoob (especificação indica 13 bytes de dados, mas validador exige 15 bytes nas posições)
      codigoMulta: '2', // Pos 66: 0 = Isento
      dataMulta: this.formatarData(dataVencimentoMaisUmDia), // Pos 67-74: DDMMAAAA - "00000000" quando isento (não usar data de vencimento)
      valorMulta: this.formatarValor(2, 15), // Pos 75-89: 15 bytes NUMÉRICO conforme validador Sicoob (especificação indica 13 bytes de dados, mas validador exige 15 bytes nas posições)
      informacaoPagador: this.formatarCampo('', 10), // 10 bytes - Preencher com espaços
      mensagem3: this.formatarCampo('', 40), // 40 bytes - Mensagem 3
      mensagem4: this.formatarCampo('', 40), // 40 bytes - Mensagem 4
      filler2: this.formatarCampo('', 20), // 20 bytes - CNAB
      codigoOcorrenciaPagador: '00000000', // Pos 200-207: 8 bytes numérico
      codigoBancoDebito: '000', // Pos 208-210: 3 bytes NUMÉRICO (não "00" com espaço)
      codigoAgenciaDebito: '00000', // Pos 211-215: 5 bytes NUMÉRICO
      digitoAgenciaDebito: this.formatarCampo('', 1), // Pos 216: 1 byte - Espaço
      contaCorrenteDebito: '000000000000', // Pos 217-228: 12 bytes NUMÉRICO (sem espaços)
      digitoContaDebito: this.formatarCampo('', 1), // Pos 229: 1 byte - Espaço
      digitoAgenciaContaDebito: this.formatarCampo('', 1), // Pos 230: 1 byte - Espaço
      avisoDebitoAutomatico: '0', // Pos 231: 1 byte NUMÉRICO (não espaço)
      filler3: this.formatarCampo('', 9), // 9 bytes - CNAB
    };
  }

  gerarSegmentoS(boleto: BoletoRemessa, numeroSequencial: number): SegmentoS {
    const dataVencimentoMaisUmDia = this.formatarDataMensagem(this.adicionarDias(boleto.data_vencimento, 1));
    const dadosTerreno = [
      boleto.terreno?.quadra ? `QD ${boleto.terreno.quadra}` : '',
      boleto.terreno?.lote ? `LT ${boleto.terreno.lote}` : '',
      boleto.cliente?.endereco_completo || '',
    ].filter(Boolean).join(' ');
    const totalParcelas = boleto.contrato?.quantidade_parcelas || 12;

    return {
      codigoBanco: this.codigoBanco,
      loteServico: '0001',
      tipoRegistro: '3',
      numeroSequencialRegistro: this.formatarNumero(numeroSequencial, 5),
      codigoSegmento: 'S',
      filler1: this.formatarCampo('', 1),
      codigoMovimentoRemessa: '01', // 01 = Entrada de título
      tipoImpressao: '3', // 3 = Corpo de Instruções da Ficha de Compensação
      mensagem5: this.formatarCampo('A partir ' + dataVencimentoMaisUmDia + ' Juros 0,03%/dia.', 40), // 40 bytes - Mensagem 5
      mensagem6: this.formatarCampo('A partir ' + dataVencimentoMaisUmDia + ' Multa 2%', 40), // 40 bytes - Mensagem 6
      mensagem7: this.formatarCampo('Não conceder desconto.', 40), // 40 bytes - Mensagem 7
      mensagem8: this.formatarCampo(dadosTerreno, 40), // 40 bytes - Mensagem 8
      mensagem9: this.formatarCampo('PARCELA ' + boleto.parcela + ' DE ' + totalParcelas, 40), // 40 bytes - Mensagem 9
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
      valorTotalTitulosCarteiraSimples: this.formatarValor(somaValores, 17), // Pos 30-46: 17 bytes conforme validador Sicoob (especificação indica 15 bytes de dados, mas validador exige 17 bytes nas posições)
      quantidadeTitulosCobrancaVinculada: this.formatarNumero('0', 6), // Pos 47-52: Não utilizado
      valorTotalTitulosCarteiraVinculada: this.formatarValor(0, 17), // Pos 53-69: 17 bytes conforme validador Sicoob
      quantidadeTitulosCobrancaCaucionada: this.formatarNumero('0', 6), // Pos 70-75: Não utilizado
      valorTotalTitulosCarteiraCaucionada: this.formatarValor(0, 17), // Pos 76-92: 17 bytes conforme validador Sicoob
      quantidadeTitulosCobrancaDescontada: this.formatarNumero('0', 6), // Pos 93-98: Não utilizado
      valorTotalTitulosCarteiraDescontada: this.formatarValor(0, 17), // Pos 99-115: 17 bytes conforme validador Sicoob (especificação indica 15 bytes de dados, mas validador exige 17 bytes nas posições)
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
        s.numeroDocumento + s.dataVencimento + s.valorTitulo + s.agenciaCobradora + // valorTitulo já tem 15 bytes (pos 86-100)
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
        t.valorTotalTitulosCarteiraDescontada + t.numeroAvisoLancamento + t.filler2; // valorTotalTitulosCarteiraDescontada já tem 17 bytes (pos 99-115)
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

