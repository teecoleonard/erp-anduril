/**
 * Modelo de Trailer de Lote CNAB 240
 * Registro tipo 5 - Trailer de Lote
 * Posições 1-240
 */
export interface TrailerLote {
  // Posições 1-3: Código do banco
  codigoBanco: string; // 756 = Sicoob

  // Posições 4-7: Lote de serviço
  loteServico: string;

  // Posições 8-8: Tipo de registro
  tipoRegistro: string; // '5'

  // Posições 9-17: Filler (brancos)
  filler1: string; // 9 espaços

  // Posições 18-23: Quantidade de registros no lote
  quantidadeRegistrosLote: string; // 6 dígitos

  // Posições 24-41: Soma dos valores dos títulos
  somaValoresTitulos: string; // 18 dígitos (valor * 100)

  // Posições 42-59: Soma das quantidades de moedas
  somaQuantidadesMoedas: string; // 18 dígitos

  // Posições 60-65: Número de aviso de débito
  numeroAvisoDebito: string; // 6 dígitos

  // Posições 66-240: Filler (brancos)
  filler2: string; // 175 espaços
}

/**
 * Modelo de Trailer de Arquivo CNAB 240
 * Registro tipo 9 - Trailer de Arquivo
 * Posições 1-240
 */
export interface TrailerArquivo {
  // Posições 1-3: Código do banco
  codigoBanco: string; // 756 = Sicoob

  // Posições 4-7: Lote de serviço (9999 para trailer de arquivo)
  loteServico: string; // '9999'

  // Posições 8-8: Tipo de registro
  tipoRegistro: string; // '9'

  // Posições 9-17: Filler (brancos)
  filler1: string; // 9 espaços

  // Posições 18-23: Quantidade de lotes do arquivo
  quantidadeLotesArquivo: string; // 6 dígitos

  // Posições 24-29: Quantidade de registros do arquivo
  quantidadeRegistrosArquivo: string; // 6 dígitos

  // Posições 30-35: Quantidade de contas para conciliação
  quantidadeContasConcil: string; // 6 dígitos

  // Posições 36-240: Filler (brancos)
  filler2: string; // 205 espaços
}

