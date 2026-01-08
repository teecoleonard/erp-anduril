/**
 * Modelo de Header de Lote de Retorno CNAB 240 - Layout Sicoob
 * Registro tipo 1
 * Posições 1-240
 * Conforme Layout do Arquivo de Retorno - CNAB240 (Sicoob)
 */
export interface HeaderLoteRetorno {
  // Posições 1-3: Código do banco
  codigoBanco: string; // 756 = Sicoob

  // Posições 4-7: Lote de serviço
  loteServico: string; // "0001", "0002", etc.

  // Posições 8-8: Tipo de registro
  tipoRegistro: string; // '1'

  // Posições 9-9: Tipo de operação
  tipoOperacao: string; // 'T'

  // Posições 10-11: Tipo de serviço
  tipoServico: string; // "01"

  // Posições 12-13: CNAB (brancos)
  filler1: string; // 2 espaços

  // Posições 14-16: Layout do lote
  versaoLayoutLote: string; // "044"

  // Posições 17-17: CNAB (brancos)
  filler2: string; // 1 espaço

  // Posições 18-18: Tipo de inscrição da empresa
  tipoInscricao: string; // '1' = CPF, '2' = CNPJ

  // Posições 19-33: Número de inscrição da empresa
  numeroInscricao: string; // 15 bytes

  // Posições 34-53: Código do convênio
  codigoConvenio: string; // 20 bytes

  // Posições 54-58: Agência (Prefixo da Cooperativa)
  agencia: string; // 5 bytes

  // Posições 59-59: Dígito verificador da agência
  digitoAgencia: string; // 1 byte - "0" no retorno

  // Posições 60-71: Número da conta corrente
  numeroConta: string; // 12 bytes

  // Posições 72-72: Dígito verificador da conta
  digitoConta: string; // 1 byte

  // Posições 73-73: Dígito verificador da agência/conta
  digitoAgenciaConta: string; // 1 byte - Branco no retorno

  // Posições 74-103: Nome da empresa
  nomeEmpresa: string; // 30 bytes

  // Posições 104-143: Mensagem 1
  mensagem1: string; // 40 bytes - Não utilizado no retorno

  // Posições 144-183: Mensagem 2
  mensagem2: string; // 40 bytes - Não utilizado no retorno

  // Posições 184-191: Número remessa/retorno
  numeroRemessaRetorno: string; // 8 bytes

  // Posições 192-199: Data de gravação remessa/retorno
  dataGravacao: string; // Formato DDMMAAAA (8 bytes)

  // Posições 200-207: Data do crédito
  dataCredito: string; // Formato DDMMAAAA (8 bytes)

  // Posições 208-240: CNAB (brancos)
  filler3: string; // 33 espaços
}

