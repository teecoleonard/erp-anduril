/**
 * Modelo de Segmento Q CNAB 240 - Layout Sicoob
 * Registro tipo 3 - Segmento Q (Dados do Pagador/Sacado)
 * Posições 1-240
 * Conforme Layout do Arquivo de Remessa - CNAB240 (Sicoob)
 */
export interface SegmentoQ {
  // Posições 1-3: Código do banco
  codigoBanco: string; // 756 = Sicoob

  // Posições 4-7: Lote de serviço
  loteServico: string;

  // Posições 8-8: Tipo de registro
  tipoRegistro: string; // '3'

  // Posições 9-13: Número sequencial do registro no lote
  numeroSequencialRegistro: string; // 5 dígitos

  // Posições 14-14: Código de segmento
  codigoSegmento: string; // 'Q'

  // Posições 15-15: CNAB (brancos)
  filler1: string; // 1 espaço

  // Posições 16-17: Código de movimento remessa
  codigoMovimentoRemessa: string; // '01' = Entrada de título

  // Posições 18-18: Tipo de inscrição do pagador
  tipoInscricaoSacado: string; // '1' = CPF, '2' = CNPJ

  // Posições 19-33: Número de inscrição do pagador
  numeroInscricaoSacado: string; // CPF/CNPJ sem formatação (15 bytes)

  // Posições 34-73: Nome do pagador
  nomeSacado: string; // 40 bytes

  // Posições 74-113: Endereço do pagador
  enderecoSacado: string; // 40 bytes

  // Posições 114-128: Bairro do pagador
  bairroSacado: string; // 15 bytes

  // Posições 129-133: CEP do pagador
  cepSacado: string; // 5 dígitos

  // Posições 134-136: Sufixo do CEP
  sufixoCep: string; // 3 dígitos

  // Posições 137-151: Cidade do pagador
  cidadeSacado: string; // 15 bytes

  // Posições 152-153: UF do pagador
  ufSacado: string; // 2 bytes

  // Posições 154-154: Tipo de inscrição do sacador/avalista
  tipoInscricaoSacador: string; // '1' = CPF, '2' = CNPJ, '0' = Não informado

  // Posições 155-169: Número de inscrição do sacador/avalista
  numeroInscricaoSacador: string; // 15 bytes

  // Posições 170-209: Nome do sacador/avalista
  nomeSacador: string; // 40 bytes

  // Posições 210-212: Código do Banco Correspondente na Compensação
  codigoBancoCorrespondente: string; // 3 bytes - "000" ou "001" (BB) ou "237" (Bradesco)

  // Posições 213-232: Nosso Número no Banco Correspondente
  nossoNumeroBancoCorrespondente: string; // 20 bytes - "000" alinhado à esquerda

  // Posições 233-240: CNAB (brancos)
  filler2: string; // 8 espaços
}

