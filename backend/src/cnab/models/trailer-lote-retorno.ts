/**
 * Modelo de Trailer de Lote de Retorno CNAB 240 - Layout Sicoob
 * Registro tipo 5
 * Posições 1-240
 * Conforme Layout do Arquivo de Retorno - CNAB240 (Sicoob)
 */
export interface TrailerLoteRetorno {
  // Posições 1-3: Código do banco
  codigoBanco: string; // 756 = Sicoob

  // Posições 4-7: Lote de serviço
  loteServico: string;

  // Posições 8-8: Tipo de registro
  tipoRegistro: string; // '5'

  // Posições 9-17: CNAB (brancos)
  filler1: string; // 9 espaços

  // Posições 18-23: Quantidade de registros no lote
  quantidadeRegistros: string; // 6 bytes

  // Posições 24-29: Quantidade de títulos em cobrança simples
  quantidadeTitulosCobrancaSimples: string; // 6 bytes

  // Posições 30-46: Valor total dos títulos em carteiras (simples)
  valorTotalTitulosCarteiraSimples: string; // 15 bytes com 2 decimais

  // Posições 47-52: Quantidade de títulos em cobrança vinculada
  quantidadeTitulosCobrancaVinculada: string; // 6 bytes

  // Posições 53-69: Valor total dos títulos em carteiras (vinculada)
  valorTotalTitulosCarteiraVinculada: string; // 15 bytes com 2 decimais

  // Posições 70-75: Quantidade de títulos em cobrança caucionada
  quantidadeTitulosCobrancaCaucionada: string; // 6 bytes

  // Posições 76-92: Valor total dos títulos em carteiras (caucionada)
  valorTotalTitulosCarteiraCaucionada: string; // 15 bytes com 2 decimais

  // Posições 93-98: Quantidade de títulos em cobrança descontada
  quantidadeTitulosCobrancaDescontada: string; // 6 bytes

  // Posições 99-115: Valor total dos títulos em carteiras (descontada)
  valorTotalTitulosCarteiraDescontada: string; // 15 bytes com 2 decimais

  // Posições 116-123: Número do aviso de lançamento
  numeroAvisoLancamento: string; // 8 bytes - Brancos no retorno

  // Posições 124-240: CNAB (brancos)
  filler2: string; // 117 espaços
}

