/**
 * Modelo de Header de Lote CNAB 240
 * Registro tipo 1 - Posições 1-240
 */
export interface HeaderLote {
  // Posições 1-3: Código do banco
  codigoBanco: string; // 756 = Sicoob

  // Posições 4-7: Lote de serviço
  loteServico: string; // '0001' para primeiro lote

  // Posições 8-8: Tipo de registro
  tipoRegistro: string; // '1'

  // Posições 9-9: Tipo de operação
  tipoOperacao: string; // 'R' = Remessa, 'T' = Retorno

  // Posições 10-11: Tipo de serviço
  tipoServico: string; // '01' = Cobrança

  // Posições 12-13: Filler (brancos)
  filler1: string; // 2 espaços

  // Posições 14-16: Versão do layout do lote
  versaoLayoutLote: string; // '040' para CNAB 240

  // Posições 17-17: Filler (brancos)
  filler2: string; // 1 espaço

  // Posições 18-18: Tipo de inscrição da empresa
  tipoInscricao: string; // '1' = CPF, '2' = CNPJ

  // Posições 19-32: Número de inscrição da empresa
  numeroInscricao: string; // CPF/CNPJ sem formatação

  // Posições 33-52: Código de transmissão
  codigoTransmissao: string; // 20 caracteres

  // Posições 53-57: Filler (brancos)
  filler3: string; // 5 espaços

  // Posições 58-70: Nome da empresa
  nomeEmpresa: string; // 13 caracteres

  // Posições 71-142: Mensagens (72 caracteres no total)
  mensagem1: string; // 72 caracteres (campo único para mensagens conforme CNAB 240)

  // Posições 143-172: Número remessa/retorno
  numeroRemessaRetorno: string; // 30 caracteres

  // Posições 173-177: Data de gravação remessa/retorno (DDMM)
  dataGravacao: string; // Formato DDMM (5 caracteres)

  // Posições 178-183: Data de crédito (DDMMAA)
  dataCredito: string; // Formato DDMMAA (opcional)

  // Posições 184-191: Filler (brancos)
  filler4: string; // 8 espaços

  // Posições 192-240: Filler (brancos)
  filler5: string; // 49 espaços
}

