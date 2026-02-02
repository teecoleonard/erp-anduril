/**
 * Interface base para processadores de retorno CNAB
 * Define o contrato que todos os processadores bancários devem implementar
 * 
 * NOTA: Por enquanto, apenas o Sicoob será implementado, mas a estrutura
 * está preparada para adicionar outros bancos no futuro.
 * Para adicionar um novo banco:
 * 1. Criar uma nova classe que implementa BaseProcessadorRetorno
 * 2. Implementar todos os métodos obrigatórios
 * 3. Registrar no factory de processadores (se necessário)
 */
export interface BaseProcessadorRetorno {
  /**
   * Código do banco (ex: '756' para Sicoob)
   */
  readonly codigoBanco: string;

  /**
   * Nome do banco (ex: 'Sicoob')
   */
  readonly nomeBanco: string;

  /**
   * Detecta se o arquivo pertence a este banco
   * @param primeiraLinha Primeira linha do arquivo (header)
   * @returns true se o arquivo pertence a este banco
   */
  detectarBanco(primeiraLinha: string): boolean;

  /**
   * Processa arquivo de retorno CNAB 240
   * @param linhas Linhas do arquivo
   * @returns Resultado do processamento
   */
  processarArquivo(linhas: string[]): ProcessamentoRetorno;
}

/**
 * Resultado do processamento de retorno
 */
export interface ProcessamentoRetorno {
  numeroRetorno: string;
  dataRetorno: string;
  quantidadeBoletos: number;
  boletosConfirmados: number;
  boletosLiquidados: number;
  boletosAposBaixa: number;
  boletosBaixados: number;
  boletosEmCarteira: number;
  boletosRejeitados: number;
  detalhes: DetalheProcessamento[];
  headerRetorno?: any; // Header do retorno para vinculação com remessa
}

/**
 * Detalhe do processamento de um boleto
 */
export interface DetalheProcessamento {
  nossoNumero: string;
  numeroDocumento: string;
  dataPagamento?: string;
  valorPago?: number;
  valorLiquido?: number;
  valorJurosMulta?: number;
  valorDesconto?: number;
  valorAbatimento?: number;
  valorIOF?: number;
  outrasDespesas?: number;
  outrosCreditos?: number;
  status: 'liquidado' | 'rejeitado' | 'baixado' | 'confirmado' | 'em_carteira' | 'apos_baixa';
  motivoRejeicao?: string;
  codigoOcorrencia?: string;
  dataVencimento?: string;
  valorTitulo?: number;
  nomePagador?: string;
  tipoInscricaoPagador?: string;
  numeroInscricaoPagador?: string;
  dataOcorrencia?: string;
}

