/**
 * Modelo de Segmento Q CNAB 240
 * Registro tipo 3 - Segmento Q (Dados do Sacado)
 * Posições 1-240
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

  // Posições 15-15: Filler (brancos)
  filler1: string; // 1 espaço

  // Posições 16-17: Código de movimento remessa
  codigoMovimentoRemessa: string; // '01' = Entrada de título

  // Posições 18-18: Tipo de inscrição do sacado
  tipoInscricaoSacado: string; // '1' = CPF, '2' = CNPJ

  // Posições 19-32: Número de inscrição do sacado
  numeroInscricaoSacado: string; // CPF/CNPJ sem formatação

  // Posições 33-62: Nome do sacado
  nomeSacado: string; // 30 caracteres

  // Posições 63-67: Endereço do sacado
  enderecoSacado: string; // 5 caracteres (logradouro)

  // Posições 68-82: Complemento do endereço
  complementoEndereco: string; // 15 caracteres

  // Posições 83-97: Bairro do sacado
  bairroSacado: string; // 15 caracteres

  // Posições 98-102: CEP do sacado
  cepSacado: string; // 5 dígitos

  // Posições 103-105: Sufixo do CEP
  sufixoCep: string; // 3 dígitos

  // Posições 106-120: Cidade do sacado
  cidadeSacado: string; // 15 caracteres

  // Posições 121-122: UF do sacado
  ufSacado: string; // 2 caracteres

  // Posições 123-132: Tipo de inscrição do sacador/avalista
  tipoInscricaoSacador: string; // '0' = Não informado

  // Posições 133-147: Número de inscrição do sacador/avalista
  numeroInscricaoSacador: string; // 15 caracteres

  // Posições 148-177: Nome do sacador/avalista
  nomeSacador: string; // 30 caracteres

  // Posições 178-182: Código BCDs correspondente
  codigoBCDs: string; // 5 dígitos

  // Posições 183-192: Identificador de carência
  identificadorCarencia: string; // 10 caracteres

  // Posições 193-240: Filler (brancos)
  filler2: string; // 48 espaços
}

