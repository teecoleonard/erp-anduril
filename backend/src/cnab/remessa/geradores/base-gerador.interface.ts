import type { Boleto } from '../../../boletos/boletos.service';
import type { CadastroContratual } from '../../../clientes/cadastro-contratual.service';
import type { Contrato } from '../../../contratos/contratos.service';
import { HeaderArquivo, HeaderLote, SegmentoP, SegmentoQ, SegmentoR, SegmentoS, TrailerLote, TrailerArquivo } from '../../models';

export interface DadosTerrenoRemessa {
  id: number;
  lote?: string;
  quadra?: string;
}

export type BoletoRemessa = Boleto & {
  cliente?: CadastroContratual;
  contrato?: Pick<Contrato, 'id' | 'terreno_id' | 'quantidade_parcelas'>;
  terreno?: DadosTerrenoRemessa;
};

/**
 * Interface base para geradores de remessa CNAB
 * Define o contrato que todos os geradores bancários devem implementar
 * 
 * NOTA: Por enquanto, apenas o Sicoob será implementado, mas a estrutura
 * está preparada para adicionar outros bancos no futuro.
 * Para adicionar um novo banco:
 * 1. Criar uma nova classe que implementa BaseGeradorRemessa
 * 2. Implementar todos os métodos obrigatórios
 * 3. Registrar no factory de geradores (se necessário)
 */
export interface BaseGeradorRemessa {
  /**
   * Código do banco (ex: '756' para Sicoob)
   */
  readonly codigoBanco: string;

  /**
   * Nome do banco (ex: 'Sicoob')
   */
  readonly nomeBanco: string;

  /**
   * Gera header do arquivo CNAB 240
   * @param dadosEmpresa Dados da empresa (CPF/CNPJ, nome, etc.)
   * @param numeroSequencial Número sequencial do arquivo
   * @returns Header do arquivo formatado
   */
  gerarHeaderArquivo(dadosEmpresa: DadosEmpresa, numeroSequencial: number): HeaderArquivo;

  /**
   * Gera header do lote CNAB 240
   * @param dadosEmpresa Dados da empresa
   * @param numeroLote Número do lote
   * @param numeroRemessa Número da remessa
   * @returns Header do lote formatado
   */
  gerarHeaderLote(dadosEmpresa: DadosEmpresa, numeroLote: number, numeroRemessa: string): HeaderLote;

  /**
   * Gera segmento P (dados do boleto) CNAB 240
   * @param boleto Dados do boleto
   * @param numeroSequencial Número sequencial do registro no lote
   * @param dadosEmpresa Dados da empresa (agência, conta, etc.)
   * @returns Segmento P formatado
   */
  gerarSegmentoP(boleto: Boleto, numeroSequencial: number, dadosEmpresa: DadosEmpresa): SegmentoP;

  /**
   * Gera segmento Q (dados do sacado/cliente) CNAB 240
   * @param boleto Dados do boleto (inclui dados do cliente)
   * @param numeroSequencial Número sequencial do registro no lote
   * @returns Segmento Q formatado
   */
  gerarSegmentoQ(boleto: BoletoRemessa, numeroSequencial: number): SegmentoQ;

  /**
   * Gera segmento R (descontos e multas) CNAB 240
   * @param boleto Dados do boleto
   * @param numeroSequencial Número sequencial do registro no lote
   * @returns Segmento R formatado
   */
  gerarSegmentoR(boleto: BoletoRemessa, numeroSequencial: number): SegmentoR;

  /**
   * Gera segmento S (mensagens) CNAB 240
   * @param boleto Dados do boleto
   * @param numeroSequencial Número sequencial do registro no lote
   * @returns Segmento S formatado
   */
  gerarSegmentoS(boleto: BoletoRemessa, numeroSequencial: number): SegmentoS;

  /**
   * Gera trailer do lote CNAB 240
   * @param numeroLote Número do lote
   * @param quantidadeRegistros Quantidade de registros no lote
   * @param somaValores Soma dos valores dos títulos
   * @param quantidadeTitulos Quantidade de títulos no lote
   * @returns Trailer do lote formatado
   */
  gerarTrailerLote(numeroLote: number, quantidadeRegistros: number, somaValores: number, quantidadeTitulos: number): TrailerLote;

  /**
   * Gera trailer do arquivo CNAB 240
   * @param quantidadeLotes Quantidade de lotes no arquivo
   * @param quantidadeRegistros Quantidade total de registros no arquivo
   * @returns Trailer do arquivo formatado
   */
  gerarTrailerArquivo(quantidadeLotes: number, quantidadeRegistros: number): TrailerArquivo;

  /**
   * Formata uma linha do arquivo CNAB 240 (240 caracteres)
   * @param registro Objeto com os dados do registro
   * @returns String formatada com 240 caracteres
   */
  formatarLinha(registro: HeaderArquivo | HeaderLote | SegmentoP | SegmentoQ | SegmentoR | SegmentoS | TrailerLote | TrailerArquivo): string;
}

/**
 * Dados da empresa para geração de remessa
 */
export interface DadosEmpresa {
  tipoInscricao: '1' | '2'; // '1' = CPF, '2' = CNPJ
  numeroInscricao: string; // CPF/CNPJ sem formatação
  codigoTransmissao: string; // Código de transmissão do banco
  nomeEmpresa: string; // Nome da empresa
  agencia: string; // Agência
  digitoAgencia: string; // Dígito da agência
  contaCorrente: string; // Conta corrente
  digitoConta: string; // Dígito da conta
  carteira: string; // Carteira
  codigoCooperativa?: string; // Código da cooperativa (4 dígitos) para Sicoob
  codigoCliente?: string; // Código do cliente/beneficiário (10 dígitos) para Sicoob
  modalidade?: string; // Modalidade (2 dígitos) para Sicoob
}

