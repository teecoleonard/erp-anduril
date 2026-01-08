/**
 * Modelo de Header do Arquivo de Retorno CNAB 240 - Layout Sicoob
 * Registro tipo 0
 * Posições 1-240
 * Conforme Layout do Arquivo de Retorno - CNAB240 (Sicoob)
 */
export interface HeaderArquivoRetorno {
  // Posições 1-3: Código do banco
  codigoBanco: string; // 756 = Sicoob

  // Posições 4-7: Lote de serviço
  loteServico: string; // "0000"

  // Posições 8-8: Tipo de registro
  tipoRegistro: string; // '0'

  // Posições 9-17: CNAB (brancos)
  filler1: string; // 9 espaços

  // Posições 18-18: Tipo de inscrição da empresa
  tipoInscricao: string; // '1' = CPF, '2' = CNPJ

  // Posições 19-32: Número de inscrição da empresa
  numeroInscricao: string; // 14 bytes

  // Posições 33-52: Código do convênio
  codigoConvenio: string; // 20 bytes - Brancos no retorno

  // Posições 53-57: Agência (Prefixo da Cooperativa)
  agencia: string; // 5 bytes

  // Posições 58-58: Dígito verificador da agência
  digitoAgencia: string; // 1 byte - "0" no retorno

  // Posições 59-70: Número da conta corrente
  numeroConta: string; // 12 bytes

  // Posições 71-71: Dígito verificador da conta
  digitoConta: string; // 1 byte

  // Posições 72-72: Dígito verificador da agência/conta
  digitoAgenciaConta: string; // 1 byte - "0" no retorno

  // Posições 73-102: Nome da empresa
  nomeEmpresa: string; // 30 bytes

  // Posições 103-132: Nome do banco
  nomeBanco: string; // 30 bytes - "SICOOB"

  // Posições 133-142: CNAB (brancos)
  filler2: string; // 10 espaços

  // Posições 143-143: Código remessa/retorno
  codigoRemessaRetorno: string; // '2' = Retorno

  // Posições 144-151: Data de geração do arquivo
  dataGeracao: string; // Formato DDMMAAAA (8 bytes)

  // Posições 152-157: Hora de geração do arquivo
  horaGeracao: string; // Formato HHMMSS (6 bytes)

  // Posições 158-163: Número sequencial do arquivo (NSA)
  numeroSequencialArquivo: string; // 6 bytes

  // Posições 164-166: Layout do arquivo
  versaoLayout: string; // "081"

  // Posições 167-171: Densidade de gravação
  densidadeGravacao: string; // "00000"

  // Posições 172-191: Reservado banco
  reservadoBanco: string; // 20 bytes - Brancos

  // Posições 192-211: Reservado empresa
  reservadoEmpresa: string; // 20 bytes - Brancos

  // Posições 212-240: CNAB (brancos)
  filler3: string; // 29 espaços
}

