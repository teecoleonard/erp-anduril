import { Boleto } from '../boletos.service';

/**
 * Interface base para provedores bancários
 * Define o contrato que todos os bancos devem implementar
 */
export interface BancoProvider {
  /**
   * Código do banco (ex: '756' para Sicoob)
   */
  readonly codigoBanco: string;

  /**
   * Nome do banco (ex: 'Sicoob')
   */
  readonly nomeBanco: string;

  /**
   * Gera nosso número único seguindo o padrão do banco
   * @param sequencialNossoNumero Sequencial já calculado no serviço de remessa
   * @param contratoId ID do contrato associado
   * @param dadosEmpresa Dados opcionais da empresa (cooperativa, código do cliente, etc.)
   * @returns Nosso número formatado conforme padrão do banco
   */
  gerarNossoNumero(sequencialNossoNumero: number, contratoId: number, dadosEmpresa?: { codigoCooperativa?: string; codigoCliente?: string }): string;

  /**
   * Calcula código de barras seguindo o padrão do banco
   * @param boleto Dados do boleto
   * @param dadosEmpresa Dados opcionais da empresa (carteira, cooperativa, modalidade, código do cliente, etc.)
   * @returns Código de barras de 44 dígitos
   */
  calcularCodigoBarras(boleto: Boleto, dadosEmpresa?: { carteira?: string; codigoCooperativa?: string; modalidade?: string; codigoCliente?: string }): string;

  /**
   * Calcula linha digitável a partir do código de barras
   * @param codigoBarras Código de barras de 44 dígitos
   * @returns Linha digitável formatada
   */
  calcularLinhaDigitavel(codigoBarras: string): string;

  /**
   * Valida se o nosso número está no formato correto do banco
   * @param nossoNumero Nosso número a ser validado
   * @returns true se válido, false caso contrário
   */
  validarNossoNumero(nossoNumero: string): boolean;
}

