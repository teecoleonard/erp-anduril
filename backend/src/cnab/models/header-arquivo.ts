/**
 * Modelo de Header de Arquivo CNAB 240 - Layout Sicoob
 * Registro tipo 0 - Posições 1-240
 * Conforme Layout do Arquivo de Remessa - CNAB240 (Sicoob)
 */
export interface HeaderArquivo {
  // Posições 1-3: Código do banco
  codigoBanco: string; // 756 = Sicoob

  // Posições 4-7: Lote de serviço (0000 para header de arquivo)
  loteServico: string; // '0000'

  // Posições 8-8: Tipo de registro
  tipoRegistro: string; // '0'

  // Posições 9-17: CNAB (brancos)
  filler1: string; // 9 espaços

  // Posições 18-18: Tipo de inscrição da empresa
  tipoInscricao: string; // '1' = CPF, '2' = CNPJ

  // Posições 19-32: Número de inscrição da empresa
  numeroInscricao: string; // CPF/CNPJ sem formatação (14 bytes)

  // Posições 33-52: Código do Convênio no Sicoob
  codigoConvenio: string; // 20 bytes - Preencher com espaços em branco

  // Posições 53-57: Prefixo da Cooperativa (Agência)
  agencia: string; // 5 bytes

  // Posições 58-58: Dígito Verificador do Prefixo
  digitoAgencia: string; // 1 byte

  // Posições 59-70: Conta Corrente
  contaCorrente: string; // 12 bytes

  // Posições 71-71: Dígito Verificador da Conta
  digitoConta: string; // 1 byte

  // Posições 72-72: Dígito Verificador da Ag/Conta
  digitoAgenciaConta: string; // 1 byte - Preencher com zeros

  // Posições 73-102: Nome da Empresa
  nomeEmpresa: string; // 30 bytes

  // Posições 103-132: Nome do Banco
  nomeBanco: string; // 30 bytes - 'SICOOB' + espaços

  // Posições 133-142: CNAB (brancos)
  filler2: string; // 10 espaços

  // Posições 143-143: Código remessa/retorno
  codigoRemessaRetorno: string; // '1' = Remessa, '2' = Retorno

  // Posições 144-151: Data de geração do arquivo (DDMMAAAA)
  dataGeracao: string; // Formato DDMMAAAA (8 bytes)

  // Posições 152-157: Hora de geração do arquivo (HHMMSS)
  horaGeracao: string; // Formato HHMMSS (6 bytes)

  // Posições 158-163: Número sequencial do arquivo
  numeroSequencialArquivo: string; // 6 dígitos

  // Posições 164-166: Versão do layout
  versaoLayout: string; // '081' para CNAB 240 (3 bytes)

  // Posições 167-171: Densidade de gravação
  densidadeGravacao: string; // '00000' (5 bytes)

  // Posições 172-191: Reservado para uso do banco
  reservadoBanco: string; // 20 bytes - Preencher com espaços em branco

  // Posições 192-211: Reservado para uso da empresa
  reservadoEmpresa: string; // 20 bytes - Preencher com espaços em branco

  // Posições 212-240: CNAB (brancos)
  filler3: string; // 29 espaços
}

