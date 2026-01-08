/**
 * Modelo de Segmento S CNAB 240 - Layout Sicoob
 * Registro tipo 3 - Segmento S (Mensagens)
 * Posições 1-240
 * Conforme Layout do Arquivo de Remessa - CNAB240 (Sicoob)
 * 
 * NOTA: O layout do Sicoob usa Tipo de Impressão '3' (Corpo de Instruções da Ficha de Compensação)
 */
export interface SegmentoS {
  // Posições 1-3: Código do banco
  codigoBanco: string; // 756 = Sicoob

  // Posições 4-7: Lote de serviço
  loteServico: string;

  // Posições 8-8: Tipo de registro
  tipoRegistro: string; // '3'

  // Posições 9-13: Número sequencial do registro no lote
  numeroSequencialRegistro: string; // 5 dígitos

  // Posições 14-14: Código de segmento
  codigoSegmento: string; // 'S'

  // Posições 15-15: CNAB (brancos)
  filler1: string; // 1 espaço

  // Posições 16-17: Código de movimento remessa
  codigoMovimentoRemessa: string; // '01' = Entrada de título

  // Posições 18-18: Tipo de Impressão
  tipoImpressao: string; // '3' = Corpo de Instruções da Ficha de Compensação do Boleto

  // Posições 19-58: Mensagem 5
  mensagem5: string; // 40 bytes - Texto para impressão no boleto

  // Posições 59-98: Mensagem 6
  mensagem6: string; // 40 bytes - Texto para impressão no boleto

  // Posições 99-138: Mensagem 7
  mensagem7: string; // 40 bytes - Texto para impressão no boleto

  // Posições 139-178: Mensagem 8
  mensagem8: string; // 40 bytes - Texto para impressão no boleto

  // Posições 179-218: Mensagem 9
  mensagem9: string; // 40 bytes - Texto para impressão no boleto

  // Posições 219-240: CNAB (brancos)
  filler2: string; // 22 espaços
}

