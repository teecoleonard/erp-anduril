/**
 * Modelo de Header de Arquivo CNAB 240
 * Registro tipo 0 - Posições 1-240
 */
export interface HeaderArquivo {
  // Posições 1-3: Código do banco
  codigoBanco: string; // 756 = Sicoob

  // Posições 4-7: Lote de serviço (0000 para header de arquivo)
  loteServico: string; // '0000'

  // Posições 8-8: Tipo de registro
  tipoRegistro: string; // '0'

  // Posições 9-17: Filler (brancos)
  filler1: string; // 9 espaços

  // Posições 18-18: Tipo de inscrição da empresa
  tipoInscricao: string; // '1' = CPF, '2' = CNPJ

  // Posições 19-32: Número de inscrição da empresa
  numeroInscricao: string; // CPF/CNPJ sem formatação

  // Posições 33-52: Código de transmissão
  codigoTransmissao: string; // 20 caracteres

  // Posições 53-57: Filler (brancos)
  filler2: string; // 5 espaços

  // Posições 58-70: Nome da empresa
  nomeEmpresa: string; // 13 caracteres

  // Posições 71-81: Nome do banco
  nomeBanco: string; // 'SICOOB' + espaços

  // Posições 82-92: Filler (brancos)
  filler3: string; // 11 espaços

  // Posições 93-93: Código remessa/retorno
  codigoRemessaRetorno: string; // '1' = Remessa, '2' = Retorno

  // Posições 94-101: Data de geração do arquivo (DDMMAAAA)
  dataGeracao: string; // Formato DDMMAAAA

  // Posições 102-107: Hora de geração do arquivo (HHMMSS)
  horaGeracao: string; // Formato HHMMSS

  // Posições 108-113: Número sequencial do arquivo
  numeroSequencialArquivo: string; // 6 dígitos

  // Posições 114-116: Versão do layout
  versaoLayout: string; // '081' para CNAB 240

  // Posições 117-117: Densidade de gravação
  densidadeGravacao: string; // '0'

  // Posições 118-129: Filler (brancos)
  filler4: string; // 12 espaços

  // Posições 130-136: Reservado para uso do banco
  reservadoBanco: string; // 7 espaços

  // Posições 137-142: Reservado para uso da empresa
  reservadoEmpresa: string; // 6 espaços

  // Posições 143-240: Filler (brancos)
  filler5: string; // 98 espaços
}

