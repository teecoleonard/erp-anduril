/**
 * Modelo de Trailer de Lote CNAB 240 - Layout Sicoob
 * Registro tipo 5 - Trailer de Lote
 * Posições 1-240
 * Conforme Layout do Arquivo de Remessa - CNAB240 (Sicoob)
 */
export interface TrailerLote {
  // Posições 1-3: Código do banco
  codigoBanco: string; // 756 = Sicoob

  // Posições 4-7: Lote de serviço
  loteServico: string;

  // Posições 8-8: Tipo de registro
  tipoRegistro: string; // '5'

  // Posições 9-17: CNAB (brancos)
  filler1: string; // 9 espaços

  // Posições 18-23: Quantidade de registros no lote
  quantidadeRegistrosLote: string; // 6 bytes

  // Posições 24-29: Totalização da Cobrança Simples - Quantidade de Títulos em Cobrança
  quantidadeTitulosCobrancaSimples: string; // 6 bytes

  // Posições 30-46: Totalização da Cobrança Simples - Valor Total dos Títulos em Carteiras
  valorTotalTitulosCarteiraSimples: string; // 17 bytes conforme validador Sicoob (especificação indica 15 bytes de dados, mas validador exige 17 bytes nas posições)

  // Posições 47-52: Totalização da Cobrança Vinculada - Quantidade de Títulos em Cobrança
  quantidadeTitulosCobrancaVinculada: string; // 6 bytes

  // Posições 53-69: Totalização da Cobrança Vinculada - Valor Total dos Títulos em Carteiras
  valorTotalTitulosCarteiraVinculada: string; // 17 bytes conforme validador Sicoob (especificação indica 15 bytes de dados, mas validador exige 17 bytes nas posições)

  // Posições 70-75: Totalização da Cobrança Caucionada - Quantidade de Títulos em Cobrança
  quantidadeTitulosCobrancaCaucionada: string; // 6 bytes

  // Posições 76-92: Totalização da Cobrança Caucionada - Valor Total dos Títulos em Carteiras
  valorTotalTitulosCarteiraCaucionada: string; // 17 bytes conforme validador Sicoob (especificação indica 15 bytes de dados, mas validador exige 17 bytes nas posições)

  // Posições 93-98: Totalização da Cobrança Descontada - Quantidade de Títulos em Cobrança
  quantidadeTitulosCobrancaDescontada: string; // 6 bytes

  // Posições 99-115: Totalização da Cobrança Descontada - Valor Total dos Títulos em Carteiras
  valorTotalTitulosCarteiraDescontada: string; // 17 bytes conforme validador Sicoob (especificação indica 15 bytes de dados, mas validador exige 17 bytes nas posições)

  // Posições 116-123: Número do Aviso de Lançamento
  numeroAvisoLancamento: string; // 8 bytes - Preencher com espaços em branco

  // Posições 124-240: CNAB (brancos)
  filler2: string; // 117 espaços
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

