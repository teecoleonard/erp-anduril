/**
 * Modelo de Segmento R CNAB 240 - Layout Sicoob
 * Registro tipo 3 - Segmento R (Descontos e Multas)
 * Posições 1-240
 * Conforme Layout do Arquivo de Remessa - CNAB240 (Sicoob)
 */
export interface SegmentoR {
  // Posições 1-3: Código do banco
  codigoBanco: string; // 756 = Sicoob

  // Posições 4-7: Lote de serviço
  loteServico: string;

  // Posições 8-8: Tipo de registro
  tipoRegistro: string; // '3'

  // Posições 9-13: Número sequencial do registro no lote
  numeroSequencialRegistro: string; // 5 dígitos

  // Posições 14-14: Código de segmento
  codigoSegmento: string; // 'R'

  // Posições 15-15: CNAB (brancos)
  filler1: string; // 1 espaço

  // Posições 16-17: Código de movimento remessa
  codigoMovimentoRemessa: string; // '01' = Entrada de título

  // Posições 18-18: Código do Desconto 2
  codigoDesconto2: string; // '0' = Não Conceder, '1' = Valor Fixo, '2' = Percentual

  // Posições 19-26: Data do Desconto 2
  dataDesconto2: string; // Formato DDMMAAAA

  // Posições 27-41: Valor/Percentual do Desconto 2
  valorDesconto2: string; // 15 bytes conforme validador Sicoob (especificação indica 13 bytes de dados, mas validador exige 15 bytes nas posições)

  // Posições 42-42: Código do Desconto 3
  codigoDesconto3: string; // '0' = Não Conceder, '1' = Valor Fixo, '2' = Percentual

  // Posições 43-50: Data do Desconto 3
  dataDesconto3: string; // Formato DDMMAAAA - "00000000"

  // Posições 51-65: Valor/Percentual do Desconto 3
  valorDesconto3: string; // 15 bytes conforme validador Sicoob (especificação indica 13 bytes de dados, mas validador exige 15 bytes nas posições)

  // Posições 66-66: Código da Multa
  codigoMulta: string; // '0' = Isento, '1' = Valor Fixo, '2' = Percentual

  // Posições 67-74: Data da Multa
  dataMulta: string; // Formato DDMMAAAA - preencher com Data de Vencimento do Título

  // Posições 75-89: Valor/Percentual da Multa
  valorMulta: string; // 15 bytes conforme validador Sicoob (posições 75-89, especificação indica 13 bytes de dados, mas validador exige 15 bytes)

  // Posições 90-99: Informação ao Pagador
  informacaoPagador: string; // 10 bytes - Preencher com espaços em branco

  // Posições 100-139: Mensagem 3
  mensagem3: string; // 40 bytes - Texto para impressão no boleto

  // Posições 140-179: Mensagem 4
  mensagem4: string; // 40 bytes - Texto para impressão no boleto

  // Posições 180-199: CNAB (brancos)
  filler2: string; // 20 espaços

  // Posições 200-207: Código de Ocorrência do Pagador
  codigoOcorrenciaPagador: string; // 8 bytes - "00000000"

  // Posições 208-210: Código do Banco na Conta do Débito
  codigoBancoDebito: string; // 3 bytes - "000"

  // Posições 211-215: Código da Agência do Débito
  codigoAgenciaDebito: string; // 5 bytes - "00000"

  // Posições 216-216: Dígito Verificador da Agência
  digitoAgenciaDebito: string; // 1 byte - Preencher com espaço

  // Posições 217-228: Conta Corrente para Débito
  contaCorrenteDebito: string; // 12 bytes - "000000000000"

  // Posições 229-229: Dígito Verificador da Conta
  digitoContaDebito: string; // 1 byte - Preencher com espaço

  // Posições 230-230: Dígito Verificador Ag/Conta
  digitoAgenciaContaDebito: string; // 1 byte - Preencher com espaço

  // Posições 231-231: Aviso para Débito Automático
  avisoDebitoAutomatico: string; // 1 byte - "0"

  // Posições 232-240: CNAB (brancos)
  filler3: string; // 9 espaços
}

