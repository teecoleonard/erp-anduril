/**
 * Modelo de Trailer de Arquivo de Retorno CNAB 240 - Layout Sicoob
 * Registro tipo 9
 * Posições 1-240
 * Conforme Layout do Arquivo de Retorno - CNAB240 (Sicoob)
 */
export interface TrailerArquivoRetorno {
  // Posições 1-3: Código do banco
  codigoBanco: string; // 756 = Sicoob

  // Posições 4-7: Lote
  loteServico: string; // "9999"

  // Posições 8-8: Tipo de registro
  tipoRegistro: string; // '9'

  // Posições 9-17: CNAB (brancos)
  filler1: string; // 9 espaços

  // Posições 18-23: Quantidade de lotes do arquivo
  quantidadeLotes: string; // 6 bytes

  // Posições 24-29: Quantidade de registros do arquivo
  quantidadeRegistros: string; // 6 bytes

  // Posições 30-35: Quantidade de contas para conciliação
  quantidadeContasConcil: string; // 6 bytes - "000000"

  // Posições 36-240: CNAB (brancos)
  filler2: string; // 205 espaços
}

