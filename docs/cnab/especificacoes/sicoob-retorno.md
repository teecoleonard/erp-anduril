# Especificações CNAB 240 - Arquivo de RETORNO Sicoob ✅ IMPLEMENTADO

**Versão Layout**: 044  
**Tipo de Arquivo**: Retorno (Código "2")  
**Data**: 30/01/2026  
**Status**: ✅ IMPLEMENTADO COM CORREÇÕES - 5 Bugs Críticos Corrigidos

---

## HEADER DO ARQUIVO (Registro Tipo 0)

| SEQ | Posição | Nº Dig | Nº Dec | Form | Campo / Descrição / Conteúdo |
|-----|---------|--------|--------|------|-----|
|     | De | Até |        |        |     |
| 01.0 | 001 | 003 | 003 | - | Num | Controle¹ | Banco | Código do Sicoob na Compensação: "756" |
| 02.0 | 004 | 007 | 004 | - | Num | | Lote | Lote de Serviço: "0000" |
| 03.0 | 008 | 008 | 001 | - | Num | | Registro | Tipo de Registro: "0" |
| 04.0 | 009 | 017 | 009 | - | Alfa | CNAB | | Uso Exclusivo FEBRABAN / CNAB: o sistema retorna com as posições em branco |
| 05.0 | 018 | 018 | 001 | - | Num | Empresa² | Inscrição | Tipo | Tipo de Inscrição da Empresa: '1' = CPF, '2' = CGC / CNPJ |
| 06.0 | 019 | 032 | 014 | - | Num | | | Número | Número de Inscrição da Empresa |
| 07.0 | 033 | 052 | 020 | - | Alfa | | Convênio | | Código do Convênio no Sicoob: o sistema retorna com as posições em branco |
| 08.0 | 053 | 057 | 005 | - | Num | | Conta Corrente³ | Agência | Código | Prefixo da Cooperativa: vide planilha "Contracapa" deste arquivo |
| 09.0 | 058 | 058 | 001 | - | Alfa | | | | DV | Dígito Verificador do Prefixo: o sistema retorna preenchimento com zero "0" |
| 10.0 | 059 | 070 | 012 | - | Num | | | Conta | Número | Conta Corrente: vide planilha "Contracapa" deste arquivo |
| 11.0 | 071 | 071 | 001 | - | Alfa | | | | DV | Dígito Verificador da Conta: vide planilha "Contracapa" deste arquivo |
| 12.0 | 072 | 072 | 001 | - | Alfa | | | DV | | Dígito Verificador da Ag/Conta: o sistema retorna as posições com zeros |
| 13.0 | 073 | 102 | 030 | - | Alfa | | Nome | | Nome da Empresa |
| 14.0 | 103 | 132 | 030 | - | Alfa | Nome do Banco | | | Nome do Banco: SICOOB |
| 15.0 | 133 | 142 | 010 | - | Alfa | CNAB | | | Uso Exclusivo FEBRABAN / CNAB: o sistema retorna com as posições em branco |
| 16.0 | 143 | 143 | 001 | - | Num | Arquivo | Código | | Código Remessa / Retorno: "2" (2 = Retorno) |
| 17.0 | 144 | 151 | 008 | - | Num | | Data de Geração | | Data de Geração do Arquivo (DDMMAAAA) |
| 18.0 | 152 | 157 | 006 | - | Num | | Hora de Geração | | Hora de Geração do Arquivo (HHMMSS) |
| 19.0 | 158 | 163 | 006 | - | Num | | Sequência (NSA) | | Número Sequencial do Arquivo: Número sequencial adotado e controlado pelo responsável pela geração do arquivo para ordenar a disposição dos arquivos encaminhados. Evoluir um número sequencial a cada header de arquivo. |
| 20.0 | 164 | 166 | 003 | - | Num | | Layout do Arquivo | | Nº da Versão do Layout do Arquivo: "081" |
| 21.0 | 167 | 171 | 005 | - | Num | | Densidade | | Densidade de Gravação do Arquivo: "00000" |
| 22.0 | 172 | 191 | 020 | - | Alfa | Reservado Banco | | | Para Uso Reservado do Banco: o sistema retorna com as posições em branco |
| 23.0 | 192 | 211 | 020 | - | Alfa | Reservado Empresa | | | Para Uso Reservado da Empresa: o sistema retorna com as posições em branco |
| 24.0 | 212 | 240 | 029 | - | Alfa | CNAB | | | Uso Exclusivo FEBRABAN / CNAB: o sistema retorna com as posições em branco |

---

**¹ Controle** - Banco origem ou destino do arquivo.  
**² Empresa** - Beneficiário que firmou o convênio de prestação de serviços com o Sicoob  
**³ Conta Corrente (Empresa)** - Número da conta do corrente do convênio firmado entre Sicoob e Beneficiário para a prestação do serviço de cobrança.

---

## HEADER DO LOTE (Registro Tipo 1)

| SEQ | Posição | Nº Dig | Nº Dec | Form | Campo / Descrição / Conteúdo |
|-----|---------|--------|--------|------|-----|
|     | De | Até |        |        |     |
| 01.1 | 001 | 003 | 003 | - | Num | Controle | Banco | Código do Banco na Compensação: "756" |
| 02.1 | 004 | 007 | 004 | - | Num | | Lote | Lote de Serviço: Número sequencial para identificar univocamente um lote de serviço. Criado e controlado pelo responsável pela geração magnética dos dados contidos no arquivo. Preencher com '0001' para o primeiro lote do arquivo. Para os demais: número do lote anterior acrescido de 1. O número não poderá ser repetido dentro do arquivo. |
| 03.1 | 008 | 008 | 001 | - | Num | | Registro | Tipo de Registro: "1" |
| 04.1 | 009 | 009 | 001 | - | Alfa | Serviço | Operação | Tipo de Operação: **"T"** (T = Titularidade/Retorno) |
| 05.1 | 010 | 011 | 002 | - | Num | | Serviço | Tipo de Serviço: "01" |
| 06.1 | 012 | 013 | 002 | - | Alfa | | CNAB | Uso Exclusivo FEBRABAN/CNAB: o sistema retorna com as posições em branco |
| 07.1 | 014 | 016 | 003 | - | Num | | Layout do Lote | Nº da Versão do Layout do Lote: "044" |
| 08.1 | 017 | 017 | 001 | - | Alfa | | CNAB | Uso Exclusivo FEBRABAN/CNAB: o sistema retorna com as posições em branco |
| 09.1 | 018 | 018 | 001 | - | Num | Empresa | Inscrição | Tipo | Tipo de Inscrição da Empresa: '1' = CPF, '2' = CGC / CNPJ |
| 10.1 | 019 | 033 | 015 | - | Num | | | Número | Nº de Inscrição da Empresa |
| 11.1 | 034 | 053 | 020 | - | Alfa | | Convênio | | Código do Convênio no Banco: o sistema retorna o código convênio da cooperativa. Caso não exista, o sistema retorna com as posições em branco. |
| 12.1 | 054 | 058 | 005 | - | Num | | C/C | Agência | Código | Prefixo da Cooperativa: vide planilha "Contracapa" deste arquivo |
| 13.1 | 059 | 059 | 001 | - | Alfa | | | | DV | Dígito Verificador do Prefixo: o sistema retorna preenchimento com zero "0" |
| 14.1 | 060 | 071 | 012 | - | Num | | | Conta | Número | Conta Corrente: vide planilha "Contracapa" deste arquivo |
| 15.1 | 072 | 072 | 001 | - | Alfa | | | | DV | Dígito Verificador da Conta: vide planilha "Contracapa" deste arquivo |
| 16.1 | 073 | 073 | 001 | - | Alfa | | | DV | | Dígito Verificador da Ag/Conta: o sistema retorna com as posições em branco |
| 17.1 | 074 | 103 | 030 | - | Alfa | | Nome | | Nome da Empresa |
| 18.1 | 104 | 143 | 040 | - | Alfa | Informação 1 | | Mensagem 1: Estes campos não serão utilizados no arquivo retorno. |
| 19.1 | 144 | 183 | 040 | - | Alfa | Informação 2 | | Mensagem 2: Estes campos não serão utilizados no arquivo retorno. |
| 20.1 | 184 | 191 | 008 | - | Num | Controle da Cobrança | Nº Rem./Ret. | Número Remessa/Retorno: Número adotado e controlado pelo responsável pela geração magnética dos dados contidos no arquivo para identificar a sequência de envio ou devolução do arquivo entre o Beneficiário e o Sicoob. |
| 21.1 | 192 | 199 | 008 | - | Num | | Dt. Gravação | Data de Gravação Remessa/Retorno (DDMMAAAA) |
| 22.1 | 200 | 207 | 008 | - | Num | Data do Crédito | | Data do Crédito: Data de efetivação do crédito referente ao pagamento do título de cobrança. Informação enviada somente no arquivo de retorno. Utilizar o formato DDMMAAAA, onde: DD = dia; MM = mês; AAAA = ano |
| 23.1 | 208 | 240 | 033 | - | Alfa | CNAB | | Uso Exclusivo FEBRABAN/CNAB: o sistema retorna com as posições em branco |

---

## REGISTRO DETALHE SEGMENTO T (Retorno de Títulos)

| SEQ | Posição | Nº Dig | Nº Dec | Form | Campo / Descrição / Conteúdo |
|-----|---------|--------|--------|------|-----|
|     | De | Até |        |        |     |
| 01.3T | 001 | 003 | 003 | - | Num | Controle | Banco | Código do Banco na Compensação: "756" |
| 02.3T | 004 | 007 | 004 | - | Num | | Lote | Lote de Serviço: Número sequencial para identificar univocamente um lote de serviço. |
| 03.3T | 008 | 008 | 001 | - | Num | | Registro | Tipo de Registro: "3" |
| 04.3T | 009 | 013 | 005 | - | Num | Serviço | Nº do Registro | Nº Sequencial do Registro no Lote: Número adotado e controlado pelo responsável pela geração magnética dos dados contidos no arquivo, para identificar a sequência de registros encaminhados no lote. Deve ser inicializado sempre em '1', em cada novo lote. |
| 05.3T | 014 | 014 | 001 | - | Alfa | | Segmento | Cód. Segmento do Registro Detalhe: "T" |
| 06.3T | 015 | 015 | 001 | - | Alfa | | CNAB | Uso Exclusivo FEBRABAN/CNAB: o sistema retorna com as posições em branco |
| 07.3T | 016 | 017 | 002 | - | Num | | Código de Movimento Retorno | Código de Movimento de Retorno: Vide tabela de códigos de movimento do Sicoob |
| 08.3T | 018 | 022 | 005 | - | Num | Empresa | C/C | Agência | Código | Prefixo da Cooperativa: vide planilha "Contracapa" deste arquivo |
| 09.3T | 023 | 023 | 001 | - | Num | | | | DV | Dígito Verificador do Prefixo: vide planilha "Contracapa" deste arquivo |
| 10.3T | 024 | 035 | 012 | - | Num | | | Conta | Número | Conta Corrente: vide planilha "Contracapa" deste arquivo |
| 11.3T | 036 | 036 | 001 | - | Num | | | | DV | Dígito Verificador da Conta: vide planilha "Contracapa" deste arquivo |
| 12.3T | 037 | 037 | 001 | - | Num | | | DV | | Dígito Verificador da Ag/Conta: o sistema retorna com as posições em branco |
| 13.3T | 038 | 057 | 020 | - | Alfa | Nosso Número | | | Nosso Número: NumTitulo - 10 posições (1 a 10); Parcela - 02 posições (11 a 12) - "01" se parcela única; Modalidade - 02 posições (13 a 14) - vide planilha "Contracapa" deste arquivo; Tipo Formulário - 01 posição (15 a 15): "1"-auto-copiativo, "3"-auto-envelopável, "4"-A4 sem envelopamento, "6"-A4 sem envelopamento 3 vias; Em branco - 05 posições (16 a 20) |
| 14.3T | 058 | 058 | 001 | - | Num | Carteira | | | Código da Carteira: vide planilha "Contracapa" deste arquivo |
| 15.3T | 059 | 073 | 015 | - | Alfa | Nº do Documento | | | Número do Documento de Cobrança: Número adotado e controlado pelo Cliente, para identificar o título de cobrança. Informação utilizada pelo Sicoob para referenciar a identificação do documento objeto de cobrança. |
| 16.3T | 074 | 081 | 008 | - | Num | Vencimento | | | Data de Vencimento do Título (DDMMAAAA) |
| 17.3T | 082 | 096 | 013 | 2 | Num | Valor do Título | | | Valor Nominal do Título |
| 18.3T | 097 | 099 | 003 | - | Num | Banco Cobr./Receb. | | | Número do Banco Cobrador / Recebedor: Só será informado nos casos de cobrança / liquidação em outros bancos. |
| 19.3T | 100 | 104 | 005 | - | Num | Ag. Cobradora | | | Código adotado pelo Banco responsável pela conta, para identificar a qual unidade está vinculada a conta corrente. |
| 20.3T | 105 | 105 | 001 | - | Num | DV | | | Dígito Verificador da Agência Recebedora. |
| 21.3T | 106 | 130 | 025 | - | Alfa | Identificação do Título na Empresa | | | Uso Empresa Beneficiário: Identificação do Título na Empresa: Campo destinado para uso do Beneficiário para identificação do Título. |
| 22.3T | 131 | 132 | 002 | - | Num | Código da Moeda | | | Código da Moeda: '02' = Dólar Americano Comercial (Venda); '09' = Real |
| 23.3T | 133 | 133 | 001 | - | Num | Dados do Pagador | Inscrição | Tipo | Tipo de Inscrição Pagador: '1' = CPF; '2' = CGC / CNPJ |
| 24.3T | 134 | 148 | 015 | - | Num | | | Número | Número de Inscrição |
| 25.3T | 149 | 188 | 040 | - | Alfa | | Nome | | Nome do Pagador |
| 26.3T | 189 | 198 | 010 | - | Num | Número do Contrato | | | Nº do Contr. da Operação de Crédito: Número adotado pela Empresa Beneficiária para identificação do número do contrato. |
| 27.3T | 199 | 213 | 013 | 2 | Num | Valor da Tar./Custas | | | Valor da Tarifa / Custas |
| 28.3T | 214 | 223 | 010 | - | Alfa | Motivo da Ocorrência | | | Código adotado pela FEBRABAN para identificar as ocorrências (rejeições, tarifas, custas, liquidação e baixas) em registros detalhe de títulos de cobrança. Poderão ser informados até cinco ocorrências distintas, incidente sobre o título. |
| 29.3T | 224 | 240 | 017 | - | Alfa | CNAB | | | Uso Exclusivo FEBRABAN/CNAB: o sistema retorna com as posições em branco |

---

## REGISTRO DETALHE SEGMENTO U (Valores e Datas do Retorno)

| SEQ | Posição | Nº Dig | Nº Dec | Form | Campo / Descrição / Conteúdo |
|-----|---------|--------|--------|------|-----|
|     | De | Até |        |        |     |
| 01.3U | 001 | 003 | 003 | - | Num | Controle | Banco | Código do Sicoob na Compensação: "756" |
| 02.3U | 004 | 007 | 004 | - | Num | | Lote | Lote de Serviço: Número sequencial para identificar univocamente um lote de serviço. |
| 03.3U | 008 | 008 | 001 | - | Num | | Registro | Tipo de Registro: "3" |
| 04.3U | 009 | 013 | 005 | - | Num | Serviço | Nº do Registro | Nº Sequencial do Registro no Lote: Número adotado e controlado pelo responsável pela geração magnética dos dados contidos no arquivo, para identificar a sequência de registros encaminhados no lote. |
| 05.3U | 014 | 014 | 001 | - | Alfa | | Segmento | Cód. Segmento do Registro Detalhe: "U" |
| 06.3U | 015 | 015 | 001 | - | Alfa | | CNAB | Uso Exclusivo FEBRABAN/CNAB: o sistema retorna com as posições em branco |
| 07.3U | 016 | 017 | 002 | - | Num | | Código de Movimento Retorno | Código de Movimento de Retorno: Vide tabela de códigos de movimento do Sicoob |
| 08.3U | 018 | 032 | 013 | 2 | Num | Dados do Título | Acréscimos | Valor dos Juros / Multa / Encargos: Valor dos acréscimos efetuados no título de cobrança, expresso em moeda corrente. |
| 09.3U | 033 | 047 | 013 | 2 | Num | | Desconto | Valor dos descontos efetuados no título de cobrança, expresso em moeda corrente. |
| 10.3U | 048 | 062 | 013 | 2 | Num | | Abatimento | Valor dos abatimentos efetuados ou cancelados no título de cobrança, expresso em moeda corrente. |
| 11.3U | 063 | 077 | 013 | 2 | Num | | IOF | Valor do IOF - Imposto sobre Operações Financeiras - recolhido sobre o Título, expresso em moeda corrente. |
| 12.3U | 078 | 092 | 013 | 2 | Num | | Valor Pago | Valor do pagamento efetuado pelo Pagador referente ao título de cobrança, expresso em moeda corrente. |
| 13.3U | 093 | 107 | 013 | 2 | Num | | Valor Líquido | Valor efetivo a ser creditado referente ao Título, expresso em moeda corrente. |
| 14.3U | 108 | 122 | 013 | 2 | Num | Outras Despesas | | Valor efetivo de despesas referente ao título de cobrança, expresso em moeda corrente. |
| 15.3U | 123 | 137 | 013 | 2 | Num | Outros Créditos | | Valor efetivo de créditos referente ao título de cobrança, expresso em moeda corrente. |
| 16.3U | 138 | 145 | 008 | - | Num | Data da Ocorrência | | Data do evento que afeta o estado do título de cobrança. Utilizar o formato DDMMAAAA, onde: DD = dia; MM = mês; AAAA = ano |
| 17.3U | 146 | 153 | 008 | - | Num | Data do Crédito | | Data do evento que afeta o estado do título de cobrança. Utilizar o formato DDMMAAAA, onde: DD = dia; MM = mês; AAAA = ano |
| 18.3U | 154 | 157 | 004 | - | Alfa | Ocorr. do Pagador | Código | o sistema retorna com as posições em branco |
| 19.3U | 158 | 165 | 008 | - | Alfa | | Data Ocorrência | Data Ocorrência: "00000000" |
| 20.3U | 166 | 180 | 013 | 2 | Num | | Valor Ocorrência | Valor da Ocorrência: "0000000000000000" |
| 21.3U | 181 | 210 | 030 | - | Alfa | | Compl. da Ocorrência | o sistema retorna com as posições em branco |
| 22.3U | 211 | 213 | 003 | - | Num | Código do Banco Correspondente | | Cód. Bco. Corresp. na Compensação: Caso o Beneficiário não tenha contratado a opção de Banco Correspondente com o Sicoob, virá preenchido com '756'; Caso o Beneficiário tenha contratado a opção de Banco Correspondente com o Sicoob virá preenchido com '001' (Banco do Brasil) |
| 23.3U | 214 | 233 | 020 | - | Num | Nº Banco Correspondente | | Código fornecido pelo Banco Correspondente para identificação do Título de Cobrança. |
| 24.3U | 234 | 240 | 007 | - | Alfa | CNAB | | Uso Exclusivo FEBRABAN/CNAB: o sistema retorna com as posições em branco |

---

## REGISTRO TRAILER DO LOTE (Registro Tipo 5)

| SEQ | Posição | Nº Dig | Nº Dec | Form | Campo / Descrição / Conteúdo |
|-----|---------|--------|--------|------|-----|
|     | De | Até |        |        |     |
| 01.5 | 001 | 003 | 003 | - | Num | Controle | Banco | Código do Banco na Compensação: "756" |
| 02.5 | 004 | 007 | 004 | - | Num | | Lote | Lote de Serviço: Número sequencial para identificar univocamente um lote de serviço. |
| 03.5 | 008 | 008 | 001 | - | Num | | Registro | Tipo de Registro: "5" |
| 04.5 | 009 | 017 | 009 | - | Alfa | CNAB | | | Uso Exclusivo FEBRABAN/CNAB: o sistema retorna com as posições em branco |
| 05.5 | 018 | 023 | 006 | - | Num | Qtde de Registros | | | Quantidade de Registros no Lote |
| 06.5 | 024 | 029 | 006 | - | Num | Totalização da Cobrança Simples | Quantidade | Quantidade de Títulos em Cobrança |
| 07.5 | 030 | 046 | 017 | 2 | Num | | Valor | Valor Total dos Títulos em Carteira |
| 08.5 | 047 | 052 | 006 | - | Num | Totalização da Cobrança Vinculada | Quantidade | Quantidade de Títulos em Cobrança |
| 09.5 | 053 | 069 | 017 | 2 | Num | | Valor | Valor Total dos Títulos em Carteira |
| 10.5 | 070 | 075 | 006 | - | Num | Totalização da Cobrança Caucionada | Quantidade | Quantidade de Títulos em Cobrança |
| 11.5 | 076 | 092 | 017 | 2 | Num | | Valor | Valor Total dos Títulos em Carteira |
| 12.5 | 093 | 098 | 006 | - | Num | Totalização da Cobrança Descontada | Quantidade | Quantidade de Títulos em Cobrança |
| 13.5 | 099 | 115 | 017 | 2 | Num | | Valor | Valor Total dos Títulos em Carteira |
| 14.5 | 116 | 123 | 008 | - | Alfa | N. do Aviso | | | Número do Aviso de Lançamento: o sistema retorna com as posições em branco |
| 15.5 | 124 | 240 | 117 | - | Alfa | CNAB | | | Uso Exclusivo FEBRABAN/CNAB: o sistema retorna com as posições em branco |

---

## REGISTRO TRAILER DO ARQUIVO (Registro Tipo 9)

| SEQ | Posição | Nº Dig | Nº Dec | Form | Campo / Descrição / Conteúdo |
|-----|---------|--------|--------|------|-----|
|     | De | Até |        |        |     |
| 01.9 | 001 | 003 | 003 | - | Num | Controle | Banco | Código do Banco na Compensação: "756" |
| 02.9 | 004 | 007 | 004 | - | Num | | Lote | Preencher com '9999' |
| 03.9 | 008 | 008 | 001 | - | Num | | Registro | Tipo de Registro: "9" |
| 04.9 | 009 | 017 | 009 | - | Alfa | CNAB | | | Uso Exclusivo FEBRABAN/CNAB: o sistema retorna com as posições em branco |
| 05.9 | 018 | 023 | 006 | - | Num | Totais | Qtde. de Lotes | Quantidade de Lotes do Arquivo |
| 06.9 | 024 | 029 | 006 | - | Num | | Qtde. de Registros | Quantidade de Registros do Arquivo |
| 07.9 | 030 | 035 | 006 | - | Num | | Qtde. de Contas Concil. | Qtde de Contas p/ Conc. (Lotes): "000000" |
| 08.9 | 036 | 240 | 205 | - | Alfa | CNAB | | | Uso Exclusivo FEBRABAN/CNAB: o sistema retorna com as posições em branco |

---

## Notas Importantes

- **Retorno vs Remessa**: Este documento descreve o arquivo de RETORNO. Para remessa, o tipo é diferente (Tipo 0 = "1"; Tipo 1, Operação = "R")
- **Segmento U Opcional**: O Segmento U (valores) pode estar ausente para alguns códigos de movimento (ex: "02" - Entrada Confirmada)
- **Valores Monetários**: Todos os campos de valores são armazenados com 2 decimais implícitos (últimos 2 dígitos são centavos)
- **Datas**: Sempre no formato DDMMAAAA
