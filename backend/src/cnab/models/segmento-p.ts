/**
 * Modelo de Segmento P CNAB 240
 * Registro tipo 3 - Segmento P (Dados do Boleto)
 * Posições 1-240
 */
export interface SegmentoP {
  // Posições 1-3: Código do banco
  codigoBanco: string; // 756 = Sicoob

  // Posições 4-7: Lote de serviço
  loteServico: string;

  // Posições 8-8: Tipo de registro
  tipoRegistro: string; // '3'

  // Posições 9-13: Número sequencial do registro no lote
  numeroSequencialRegistro: string; // 5 dígitos

  // Posições 14-14: Código de segmento
  codigoSegmento: string; // 'P'

  // Posições 15-15: Filler (brancos)
  filler1: string; // 1 espaço

  // Posições 16-17: Código de movimento remessa
  codigoMovimentoRemessa: string; // '01' = Entrada de título

  // Posições 18-22: Agência mantenedora da conta
  agencia: string; // 5 dígitos

  // Posições 23-23: Dígito verificador da agência
  digitoAgencia: string; // 1 caractere

  // Posições 24-35: Número da conta corrente
  numeroConta: string; // 12 dígitos

  // Posições 36-36: Dígito verificador da conta
  digitoConta: string; // 1 caractere

  // Posições 37-37: Dígito verificador da agência/conta
  digitoAgenciaConta: string; // 1 caractere

  // Posições 38-57: Nosso número
  nossoNumero: string; // 20 caracteres

  // Posições 58-58: Código da carteira
  codigoCarteira: string; // '1' = Simples

  // Posições 59-59: Forma de cadastramento do título
  formaCadastramento: string; // '0' conforme layout Sicoob

  // Posições 60-60: Tipo de documento
  tipoDocumento: string; // 1 byte - Preencher com espaço em branco conforme layout Sicoob

  // Posições 61-61: Identificação da emissão do boleto
  identificacaoEmissao: string; // '2' = Cliente emite

  // Posições 62-62: Identificação da entrega do boleto
  identificacaoEntrega: string; // '1' = Entrega via correio

  // Posições 63-77: Número do documento
  numeroDocumento: string; // 15 caracteres

  // Posições 78-85: Data de vencimento do título (DDMMAAAA)
  dataVencimento: string; // Formato DDMMAAAA

  // Posições 86-100: Valor nominal do título
  valorTitulo: string; // 15 bytes conforme validador Sicoob (especificação indica 13 bytes de dados, mas validador exige 15 bytes nas posições)

  // Posições 101-105: Agência encarregada da cobrança
  agenciaCobradora: string; // 5 dígitos (00000 se não houver)

  // Posições 106-106: Dígito verificador da agência cobradora
  digitoAgenciaCobradora: string; // 1 caractere

  // Posições 107-108: Espécie do título
  especieTitulo: string; // '01' = Duplicata

  // Posições 109-109: Identificação de título aceito/não aceito
  aceite: string; // 'N' = Não aceito

  // Posições 110-117: Data de emissão do título (DDMMAAAA)
  dataEmissao: string; // Formato DDMMAAAA

  // Posições 118-118: Código do juros de mora
  codigoJurosMora: string; // '1' = Valor por dia

  // Posições 119-126: Data do juros de mora (DDMMAAAA)
  dataJurosMora: string; // Formato DDMMAAAA

  // Posições 127-141: Valor do juros de mora por dia/taxa
  valorJurosMora: string; // 15 bytes conforme validador Sicoob (especificação indica 13 bytes de dados, mas validador exige 15 bytes nas posições)

  // Posições 142-142: Código do desconto 1
  codigoDesconto1: string; // '0' = Sem desconto

  // Posições 143-150: Data do desconto 1 (DDMMAAAA)
  dataDesconto1: string; // Formato DDMMAAAA

  // Posições 151-165: Valor/percentual do desconto 1
  valorDesconto1: string; // 15 bytes conforme validador Sicoob (especificação indica 13 bytes de dados, mas validador exige 15 bytes nas posições)

  // Posições 166-180: Valor do IOF a ser recolhido
  valorIOF: string; // 15 bytes conforme validador Sicoob (especificação indica 13 bytes de dados, mas validador exige 15 bytes nas posições)

  // Posições 181-195: Valor do abatimento
  valorAbatimento: string; // 15 bytes conforme validador Sicoob (posições 181-195, especificação indica 13 bytes de dados, mas validador exige 15 bytes)

  // Posições 196-220: Identificação do título na empresa
  identificacaoTituloEmpresa: string; // 25 caracteres

  // Posições 221-221: Código para protesto
  codigoProtesto: string; // '3' = Não protestar

  // Posições 222-223: Número de dias para protesto
  numeroDiasProtesto: string; // 2 dígitos

  // Posições 224-224: Código para baixa/devolução
  codigoBaixaDevolucao: string; // '0' conforme layout Sicoob

  // Posições 225-227: Número de dias para baixa/devolução
  numeroDiasBaixaDevolucao: string; // 3 bytes - Preencher com espaços em branco conforme layout Sicoob

  // Posições 228-229: Código da moeda
  codigoMoeda: string; // '09' = Real

  // Posições 230-239: Número do contrato de operação de crédito
  numeroContratoOperacao: string; // 10 bytes conforme layout Sicoob
}

