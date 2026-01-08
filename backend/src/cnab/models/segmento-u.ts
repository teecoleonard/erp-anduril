/**
 * Modelo de Segmento U CNAB 240 - Layout Sicoob (Retorno)
 * Registro tipo 3 - Segmento U (Retorno de Títulos - Valores)
 * Posições 1-240
 * Conforme Layout do Arquivo de Retorno - CNAB240 (Sicoob)
 */
export interface SegmentoU {
  // Posições 1-3: Código do banco
  codigoBanco: string; // 756 = Sicoob

  // Posições 4-7: Lote de serviço
  loteServico: string;

  // Posições 8-8: Tipo de registro
  tipoRegistro: string; // '3'

  // Posições 9-13: Número sequencial do registro no lote
  numeroSequencialRegistro: string; // 5 dígitos

  // Posições 14-14: Código de segmento
  codigoSegmento: string; // 'U'

  // Posições 15-15: CNAB (brancos)
  filler1: string; // 1 espaço

  // Posições 16-17: Código de movimento retorno
  codigoMovimentoRetorno: string; // Ver códigos no layout (02, 03, 06, 09, etc.)

  // Posições 18-32: Valor dos juros/multa/encargos
  valorJurosMultaEncargos: string; // 13 bytes com 2 decimais

  // Posições 33-47: Valor dos descontos
  valorDesconto: string; // 13 bytes com 2 decimais

  // Posições 48-62: Valor dos abatimentos
  valorAbatimento: string; // 13 bytes com 2 decimais

  // Posições 63-77: Valor do IOF
  valorIOF: string; // 13 bytes com 2 decimais

  // Posições 78-92: Valor pago
  valorPago: string; // 13 bytes com 2 decimais

  // Posições 93-107: Valor líquido
  valorLiquido: string; // 13 bytes com 2 decimais

  // Posições 108-122: Outras despesas
  outrasDespesas: string; // 13 bytes com 2 decimais

  // Posições 123-137: Outros créditos
  outrosCreditos: string; // 13 bytes com 2 decimais

  // Posições 138-145: Data da ocorrência (DDMMAAAA)
  dataOcorrencia: string; // Formato DDMMAAAA (8 bytes)

  // Posições 146-153: Data do crédito (DDMMAAAA)
  dataCredito: string; // Formato DDMMAAAA (8 bytes)

  // Posições 154-157: Código da ocorrência do pagador
  codigoOcorrenciaPagador: string; // 4 bytes - Espaços em branco

  // Posições 158-165: Data ocorrência do pagador
  dataOcorrenciaPagador: string; // 8 bytes - "00000000"

  // Posições 166-180: Valor ocorrência do pagador
  valorOcorrenciaPagador: string; // 13 bytes com 2 decimais - "0000000000000"

  // Posições 181-210: Complemento da ocorrência
  complementoOcorrencia: string; // 30 bytes - Espaços em branco

  // Posições 211-213: Código do banco correspondente
  codigoBancoCorrespondente: string; // 3 bytes - '756' ou '001' (BB)

  // Posições 214-233: Nosso número no banco correspondente
  nossoNumeroBancoCorrespondente: string; // 20 bytes

  // Posições 234-240: CNAB (brancos)
  filler2: string; // 7 espaços
}

