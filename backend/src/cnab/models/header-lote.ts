/**
 * Modelo de Header de Lote CNAB 240 - Layout Sicoob
 * Registro tipo 1 - Posições 1-240
 * Conforme Layout do Arquivo de Remessa - CNAB240 (Sicoob)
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

  // Posições 12-13: CNAB (brancos)
  filler1: string; // 2 espaços

  // Posições 14-16: Versão do layout do lote
  versaoLayoutLote: string; // '040' para CNAB 240

  // Posições 17-17: CNAB (brancos)
  filler2: string; // 1 espaço

  // Posições 18-18: Tipo de inscrição da empresa
  tipoInscricao: string; // '1' = CPF, '2' = CNPJ

  // Posições 19-33: Número de inscrição da empresa
  numeroInscricao: string; // CPF/CNPJ sem formatação (15 bytes)

  // Posições 34-53: Código do Convênio no Banco
  codigoConvenio: string; // 20 bytes - Preencher com espaços em branco

  // Posições 54-58: Prefixo da Cooperativa (Agência)
  agencia: string; // 5 bytes

  // Posições 59-59: Dígito Verificador do Prefixo
  digitoAgencia: string; // 1 byte

  // Posições 60-71: Conta Corrente
  contaCorrente: string; // 12 bytes

  // Posições 72-72: Dígito Verificador da Conta
  digitoConta: string; // 1 byte

  // Posições 73-73: Dígito Verificador da Ag/Conta
  digitoAgenciaConta: string; // 1 byte - Preencher com espaços em branco

  // Posições 74-103: Nome da Empresa
  nomeEmpresa: string; // 30 bytes

  // Posições 104-143: Mensagem 1
  mensagem1: string; // 40 bytes - Texto para impressão nos boletos do lote

  // Posições 144-183: Mensagem 2
  mensagem2: string; // 40 bytes - Texto para impressão nos boletos do lote

  // Posições 184-191: Número Remessa/Retorno
  numeroRemessaRetorno: string; // 8 bytes - Número adotado para identificar sequência de envio

  // Posições 192-199: Data de Gravação Remessa/Retorno
  dataGravacao: string; // 8 bytes - Formato DDMMAAAA

  // Posições 200-207: Data do Crédito
  dataCredito: string; // 8 bytes - Formato DDMMAAAA - "00000000"

  // Posições 208-240: CNAB (brancos)
  filler3: string; // 33 espaços
}

