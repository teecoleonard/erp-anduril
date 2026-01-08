/**
 * Modelo de Segmento T CNAB 240 - Layout Sicoob (Retorno)
 * Registro tipo 3 - Segmento T (Retorno de Títulos)
 * Posições 1-240
 * Conforme Layout do Arquivo de Retorno - CNAB240 (Sicoob)
 */
export interface SegmentoT {
  // Posições 1-3: Código do banco
  codigoBanco: string; // 756 = Sicoob

  // Posições 4-7: Lote de serviço
  loteServico: string;

  // Posições 8-8: Tipo de registro
  tipoRegistro: string; // '3'

  // Posições 9-13: Número sequencial do registro no lote
  numeroSequencialRegistro: string; // 5 dígitos

  // Posições 14-14: Código de segmento
  codigoSegmento: string; // 'T'

  // Posições 15-15: CNAB (brancos)
  filler1: string; // 1 espaço

  // Posições 16-17: Código de movimento retorno
  codigoMovimentoRetorno: string; // Ver códigos no layout (02, 03, 06, 09, etc.)

  // Posições 18-22: Agência mantenedora da conta
  agencia: string; // 5 dígitos

  // Posições 23-23: Dígito verificador da agência
  digitoAgencia: string; // 1 dígito

  // Posições 24-35: Número da conta corrente
  numeroConta: string; // 12 dígitos

  // Posições 36-36: Dígito verificador da conta
  digitoConta: string; // 1 dígito

  // Posições 37-37: Dígito verificador da agência/conta
  digitoAgenciaConta: string; // 1 caractere

  // Posições 38-57: Nosso número
  nossoNumero: string; // 20 caracteres

  // Posições 58-58: Código da carteira
  codigoCarteira: string; // 1 dígito

  // Posições 59-73: Número do documento de cobrança
  numeroDocumento: string; // 15 caracteres

  // Posições 74-81: Data de vencimento do título (DDMMAAAA)
  dataVencimento: string; // Formato DDMMAAAA (8 bytes)

  // Posições 82-96: Valor nominal do título
  valorTitulo: string; // 13 bytes com 2 decimais

  // Posições 97-99: Número do banco cobrador/recebedor
  numeroBancoCobradorRecebedor: string; // 3 bytes

  // Posições 100-104: Agência cobradora
  agenciaCobradora: string; // 5 dígitos

  // Posições 105-105: Dígito verificador da agência recebedora
  digitoAgenciaCobradora: string; // 1 dígito

  // Posições 106-130: Identificação do título na empresa
  identificacaoTituloEmpresa: string; // 25 caracteres

  // Posições 131-132: Código da moeda
  codigoMoeda: string; // '02' = Dólar, '09' = Real

  // Posições 133-133: Tipo de inscrição do pagador
  tipoInscricaoPagador: string; // '1' = CPF, '2' = CNPJ

  // Posições 134-148: Número de inscrição do pagador
  numeroInscricaoPagador: string; // 15 bytes

  // Posições 149-188: Nome do pagador
  nomePagador: string; // 40 bytes

  // Posições 189-198: Número do contrato da operação de crédito
  numeroContrato: string; // 10 bytes

  // Posições 199-213: Valor da tarifa/custas
  valorTarifaCustas: string; // 13 bytes com 2 decimais

  // Posições 214-223: Motivo da ocorrência
  motivoOcorrencia: string; // 10 bytes - Código da ocorrência

  // Posições 224-240: CNAB (brancos)
  filler2: string; // 17 espaços
}

