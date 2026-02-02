# Especificações Sicoob Implementadas

## ✅ Implementações Concluídas

### 1. **Cálculo do Nosso Número**

Conforme especificação do Sicoob:
- **Número da Cooperativa**: 4 dígitos (configurável via `SICOOB_COOPERATIVA`)
- **Código do Cliente**: 10 dígitos (configurável via `SICOOB_CODIGO_CLIENTE`)
- **Nosso Número**: 7 dígitos (iniciado em 1, baseado no `boletoId`)
- **DV**: Calculado com constante **3197** e módulo 11

**Método de cálculo do DV:**
1. Concatenar: Cooperativa(4) + Cliente(10) + Nosso Número(7) = 21 dígitos
2. Iterar a sequência de trás para frente (do último dígito para o primeiro)
3. Alinhar constante 3197 repetida de trás para frente (começando do último dígito da constante: 7)
4. Multiplicar cada dígito da sequência pelo correspondente da constante
5. Somar resultados
6. Calcular módulo 11
7. Se resto = 0 ou 1, DV = 0; caso contrário, DV = 11 - resto

**Formato final**: 8 dígitos (7 do nosso número + 1 do DV)

---

### 2. **Fator de Vencimento**

**Data base antiga**: 03/07/2000
**Nova data base** (a partir de 22/02/2025): 22/02/2025

**Fórmula**: `(data vencimento - data base) + 1000`

**Implementação**:
- Verifica automaticamente se a data é >= 22/02/2025
- Usa a data base apropriada
- Se não houver data de vencimento, retorna "0000"

---

### 3. **Código de Barras (44 dígitos)**

**Estrutura**:
- Posições 01-03: Código do banco (756)
- Posição 04: Código da moeda (9 = Real)
- Posição 05: **DV do código de barras** (módulo 11)
- Posições 06-09: Fator de vencimento
- Posições 10-19: Valor do título (10 dígitos, em centavos)
- Posições 20-44: **Campo livre** (25 dígitos)

**Campo Livre (25 dígitos)**:
- Posição 20 (1 dígito): Código da carteira
- Posições 21-24 (4 dígitos): Código da agência/cooperativa
- Posições 25-26 (2 dígitos): Código da modalidade
- Posições 27-33 (7 dígitos): Código do associado/cliente (últimos 7 dígitos do código de 10)
- Posições 34-41 (8 dígitos): Nosso número do boleto (7 dígitos + 1 DV)
- Posições 42-44 (3 dígitos): Número da parcela ("001" se parcela única)

**Cálculo do DV do código de barras (módulo 11)**:
- Multiplicadores: 2, 3, 4, 5, 6, 7, 8, 9 (da direita para esquerda)
- Se resultado for 0, 1 ou > 9, usar **1**
- Caso contrário, usar **11 - resto**

---

### 4. **Linha Digitável**

**Formato**: `AAABC.DDDDE FFGGG.GGGGHI HHHHH.HHJJJK L MMMMNNNNNNNNNNNN`

**Campo 1 (AAABC.DDDDE)** - 9 dígitos + DV:
- A = Código do Sicoob (756) - posições 1-3
- B = Código da moeda (9) - posição 4
- C = Código da carteira - posição 20 do campo livre
- D = Código da agência/cooperativa - posições 21-24 do campo livre
- E = DV do Campo 1 (módulo 10)

**Campo 2 (FFGGG.GGGGHI)** - 12 dígitos + DV:
- F = Código da modalidade - posições 25-26 do campo livre
- G = Código do beneficiário/cliente - posições 27-33 do campo livre
- H = Primeiros dígitos do nosso número - posições 34-36 do campo livre
- I = DV do Campo 2 (módulo 10)

**Campo 3 (HHHHH.HHJJJK)** - 8 dígitos + DV:
- H = Resto do nosso número - posições 37-41 do campo livre
- J = Número da parcela - posições 42-44 do campo livre
- K = DV do Campo 3 (módulo 10)

**Campo 4 (L)**:
- L = DV do código de barras (posição 5)

**Campo 5 (MMMMNNNNNNNNNNNN)**:
- M = Fator de vencimento - posições 6-9 (4 dígitos)
- N = Valor do documento - posições 10-19 (10 dígitos)

**Cálculo do DV da linha digitável (módulo 10)**:
1. Multiplicadores começam com **2**, sempre pela direita, alternando **1 e 2**
2. Multiplicar cada algarismo pelo seu respectivo peso
3. Se resultado > 9, somar os dígitos até reduzir a um único algarismo
4. Subtrair o total da dezena imediatamente superior
5. O resultado é o dígito verificador

---

### 5. **Validação de CPF/CNPJ**

✅ **Implementado e integrado**:
- Validação de formato (regex)
- Validação de dígitos verificadores
- Integrado no DTO (`@IsCPF()`)
- Validação adicional no Service
- Validação no módulo CNAB (dados da empresa)

---

---

## 📋 Especificações Detalhadas dos Registros CNAB 240

### HEADER DO ARQUIVO (Registro Tipo 0)

| SEQ | Posição De | Posição Até | Nº Dig | Nº Dec | Form | Campo | Descrição / Conteúdo |
|-----|------------|-------------|--------|--------|------|-------|---------------------|
| 01.0 | 001 | 003 | 003 | - | Num | Banco | Código do Sicoob na Compensação: "756" |
| 02.0 | 004 | 007 | 004 | - | Num | Lote | Lote de Serviço: "0000" |
| 03.0 | 008 | 008 | 001 | - | Num | Registro | Tipo de Registro: "0" |
| 04.0 | 009 | 017 | 009 | - | Alfa | CNAB | Uso Exclusivo FEBRABAN / CNAB: Preencher com espaços em branco |
| 05.0 | 018 | 018 | 001 | - | Num | Inscrição - Tipo | Tipo de Inscrição da Empresa: '1' = CPF, '2' = CGC / CNPJ |
| 06.0 | 019 | 032 | 014 | - | Num | Inscrição - Número | Número de Inscrição da Empresa |
| 07.0 | 033 | 052 | 020 | - | Alfa | Convênio | Código do Convênio no Sicoob: Preencher com espaços em branco |
| 08.0 | 053 | 057 | 005 | - | Num | Conta Corrente³ - Agência - Código | Prefixo da Cooperativa: vide planilha "Contracapa" deste arquivo |
| 09.0 | 058 | 058 | 001 | - | Alfa | Conta Corrente³ - Agência - DV | Dígito Verificador do Prefixo: vide planilha "Contracapa" deste arquivo |
| 10.0 | 059 | 070 | 012 | - | Num | Conta Corrente³ - Conta - Número | Conta Corrente: vide planilha "Contracapa" deste arquivo |
| 11.0 | 071 | 071 | 001 | - | Alfa | Conta Corrente³ - Conta - DV | Dígito Verificador da Conta: vide planilha "Contracapa" deste arquivo |
| 12.0 | 072 | 072 | 001 | - | Alfa | Conta Corrente³ - DV | Dígito Verificador da Ag/Conta: Preencher com zeros |
| 13.0 | 073 | 102 | 030 | - | Alfa | Nome | Nome da Empresa |
| 14.0 | 103 | 132 | 030 | - | Alfa | Nome do Banco | Nome do Banco: SICOOB |
| 15.0 | 133 | 142 | 010 | - | Alfa | CNAB | Uso Exclusivo FEBRABAN / CNAB: Preencher com espaços em branco |
| 16.0 | 143 | 143 | 001 | - | Num | Código | Código Remessa / Retorno: "1" |
| 17.0 | 144 | 151 | 008 | - | Num | Data de Geração | Data de Geração do Arquivo |
| 18.0 | 152 | 157 | 006 | - | Num | Hora de Geração | Hora de Geração do Arquivo |
| 19.0 | 158 | 163 | 006 | - | Num | Seqüência (NSA) | Número Seqüencial do Arquivo: Número seqüencial adotado e controlado pelo responsável pela geração do arquivo para ordenar a disposição dos arquivos encaminhados. Evoluir um número seqüencial a cada header de arquivo. |
| 20.0 | 164 | 166 | 003 | - | Num | Layout do Arquivo | Nº da Versão do Layout do Arquivo: "081" |
| 21.0 | 167 | 171 | 005 | - | Num | Densidade | Densidade de Gravação do Arquivo: "00000" |
| 22.0 | 172 | 191 | 020 | - | Alfa | Reservado Banco | Para Uso Reservado do Banco: Preencher com espaços em branco |
| 23.0 | 192 | 211 | 020 | - | Alfa | Reservado Empresa | Para Uso Reservado da Empresa: Preencher com espaços em branco |
| 24.0 | 212 | 240 | 029 | - | Alfa | CNAB | Uso Exclusivo FEBRABAN / CNAB: Preencher com espaços em branco |

---

### HEADER DO LOTE (Registro Tipo 1)

| SEQ | Posição De | Posição Até | Nº Dig | Nº Dec | Form | Campo | Descrição / Conteúdo |
|-----|------------|-------------|--------|--------|------|-------|---------------------|
| 01.1 | 001 | 003 | 003 | - | Num | Banco | Código do Banco na Compensação: "756" |
| 02.1 | 004 | 007 | 004 | - | Num | Controle / Lote | Lote de Serviço: Número seqüencial para identificar univocamente um lote de serviço. Criado e controlado pelo responsável pela geração magnética dos dados contidos no arquivo. Preencher com '0001' para o primeiro lote do arquivo. Para os demais: número do lote anterior acrescido de 1. O número não poderá ser repetido dentro do arquivo. |
| 03.1 | 008 | 008 | 001 | - | Num | Registro | Tipo de Registro: "1" |
| 04.1 | 009 | 009 | 001 | - | Alfa | Operação | Tipo de Operação: **"T"** (Retorno; "R" para Remessa) |
| 05.1 | 010 | 011 | 002 | - | Num | Serviço | Tipo de Serviço: "01" |
| 06.1 | 012 | 013 | 002 | - | Alfa | CNAB | Uso Exclusivo FEBRABAN/CNAB: Preencher com espaços em branco |
| 07.1 | 014 | 016 | 003 | - | Num | Layout do Lote | Nº da Versão do Layout do Lote: **"044"** (versão atual; anteriormente era "040") |
| 08.1 | 017 | 017 | 001 | - | Alfa | CNAB | Uso Exclusivo FEBRABAN/CNAB: Preencher com espaços em branco |
| 09.1 | 018 | 018 | 001 | - | Num | Empresa / Inscrição / Tipo | Tipo de Inscrição da Empresa: '1' = CPF, '2' = CGC / CNPJ |
| 10.1 | 019 | 033 | 015 | - | Num | Empresa / Inscrição / Número | N° de Inscrição da Empresa |
| 11.1 | 034 | 053 | 020 | - | Alfa | Empresa / Convênio | Código do Convênio no Banco: Preencher com espaços em branco |
| 12.1 | 054 | 058 | 005 | - | Num | Empresa / C/C / Agência / Código | Prefixo da Cooperativa: vide planilha "Contracapa" deste arquivo |
| 13.1 | 059 | 059 | 001 | - | Alfa | Empresa / C/C / Agência / DV | Dígito Verificador do Prefixo: vide planilha "Contracapa" deste arquivo |
| 14.1 | 060 | 071 | 012 | - | Num | Empresa / C/C / Conta / Número | Conta Corrente: vide planilha "Contracapa" deste arquivo |
| 15.1 | 072 | 072 | 001 | - | Alfa | Empresa / C/C / Conta / DV | Dígito Verificador da Conta: vide planilha "Contracapa" deste arquivo |
| 16.1 | 073 | 073 | 001 | - | Alfa | Empresa / C/C / DV | Dígito Verificador da Ag/Conta: Preencher com espaços em branco |
| 17.1 | 074 | 103 | 030 | - | Alfa | Empresa / Nome | Nome da Empresa |
| 18.1 | 104 | 143 | 040 | - | Alfa | Informação 1 | Mensagem 1: Texto referente a mensagens que serão impressas em todos os boletos referentes ao mesmo lote. Estes campos não serão utilizados no arquivo retorno. |
| 19.1 | 144 | 183 | 040 | - | Alfa | Informação 2 | Mensagem 2: Texto referente a mensagens que serão impressas em todos os boletos referentes ao mesmo lote. Estes campos não serão utilizados no arquivo retorno. |
| 20.1 | 184 | 191 | 008 | - | Num | Controle da Cobrança / N° Rem./Ret. | Número Remessa/Retorno: Número adotado e controlado pelo responsável pela geração magnética dos dados contidos no arquivo para identificar a seqüência de envio ou devolução do arquivo entre o Beneficiário e o Sicoob. Caso número não seja informado, retornará zeros. |
| 21.1 | 192 | 199 | 008 | - | Num | Dt. Gravação | Data de Gravação Remessa/Retorno |
| 22.1 | 200 | 207 | 008 | - | Num | Data do Crédito | Data do Crédito: "00000000" |
| 23.1 | 208 | 240 | 033 | - | Alfa | CNAB | Uso Exclusivo FEBRABAN/CNAB: Preencher com espaços em branco |

---

### REGISTRO DETALHE SEGMENTO P (Registro Tipo 3, Segmento P)

| SEQ | Posição De | Posição Até | Nº Dig | Nº Dec | Form | Campo | Descrição / Conteúdo |
|-----|------------|-------------|--------|--------|------|-------|---------------------|
| 01.3P | 001 | 003 | 003 | - | Num | Banco | Código do Banco na Compensação: "756" |
| 02.3P | 004 | 007 | 004 | - | Num | Lote | Número seqüencial para identificar univocamente um lote de serviço. Preencher com '0001' para o primeiro lote do arquivo. Para os demais: número do lote anterior acrescido de 1. |
| 03.3P | 008 | 008 | 001 | - | Num | Registro | Tipo de Registro: "3" |
| 04.3P | 009 | 013 | 005 | - | Num | N° do Registro | Número adotado para identificar a sequência de registros encaminhados no lote. Preencher com '00001' para o primeiro segmento P do lote do arquivo. |
| 05.3P | 014 | 014 | 001 | - | Alfa | Segmento | Cód. Segmento do Registro Detalhe: "P" |
| 06.3P | 015 | 015 | 001 | - | Alfa | CNAB | Uso Exclusivo FEBRABAN/CNAB: Preencher com espaços em branco |
| 07.3P | 016 | 017 | 002 | - | Num | Cód. Mov. | Código de Movimento Remessa: '01' = Entrada de Títulos, '02' = Solicitação de Baixa, '06' = Prorrogação de Vencimento, '09' = Protestar, '10' = Desistência do Protesto e Baixar Título, '11' = Desistência do Protesto e manter em carteira, '31' = Alterações de outros dados |
| 08.3P | 018 | 022 | 005 | - | Num | Agência | Prefixo da Cooperativa: vide planilha "Contracapa" deste arquivo |
| 09.3P | 023 | 023 | 001 | - | Alfa | Dígito Verificador da Agência | vide planilha "Contracapa" deste arquivo |
| 10.3P | 024 | 035 | 012 | - | Num | Conta Corrente | vide planilha "Contracapa" deste arquivo |
| 11.3P | 036 | 036 | 001 | - | Alfa | Dígito Verificador da Conta | vide planilha "Contracapa" deste arquivo |
| 12.3P | 037 | 037 | 001 | - | Alfa | DV | Preencher com espaços em branco |
| 13.3P | 038 | 057 | 020 | - | Alfa | Nosso Número | Nosso Número: Se Sicoob Emite: NumTitulo (10 posições, preencher com zeros), Parcela (02 posições, "01" para parcela única), Modalidade (02 posições, "vide planilha 'Contracapa'"), Tipo Formulário (01 posição: "1"-auto-copiativo, "3"-auto-envelopável, "4"-A4 sem envelopamento, "6"-A4 sem envelopamento 3 vias), 05 posições em branco. Se Beneficiário Emite: NumTitulo (10 posições, "Vide planilha "02. Especificações do Boleto""), Parcela (02 posições, "01" para parcela única), Modalidade (02 posições, "vide planilha 'Contracapa'"), Tipo Formulário (01 posição: "1"-auto-copiativo, "3"-auto-envelopável, "4"-A4 sem envelopamento, "6"-A4 sem envelopamento 3 vias), 05 posições em branco |
| 14.3P | 058 | 058 | 001 | - | Num | Carteira | Código da Carteira: vide planilha "Contracapa" deste arquivo |
| 15.3P | 059 | 059 | 001 | - | Num | Forma Cadastramento | Forma de Cadastramento do Título na Cobrança: '0' conforme layout Sicoob |
| 16.3P | 060 | 060 | 001 | - | Alfa | Tipo Documento | Tipo de Documento: Preencher com espaço em branco conforme layout Sicoob |
| 17.3P | 061 | 061 | 001 | - | Num | Emissão Boleto | Identificação da Emissão do Boleto de Pagamento: '1' Sicoob Emite, '2' Beneficiário Emite |
| 18.3P | 062 | 062 | 001 | - | Alfa | Distrib. Boleto | Identificação da Distribuição do Boleto de Pagamento: '1' Sicoob Distribui, '2' Beneficiário Distribui |
| 19.3P | 063 | 077 | 015 | - | Alfa | Nº do Documento | Número adotado e controlado pelo Cliente, para identificar o título de cobrança. |
| 20.3P | 078 | 085 | 008 | - | Num | Data Vencimento | Data de Vencimento do Título (DDMMAAAA) |
| 21.3P | 086 | 100 | 013 | 02 | Num | Valor Título | Valor Nominal do Título (13 bytes com 2 decimais conforme layout Sicoob) |
| 22.3P | 101 | 105 | 005 | - | Num | Ag. Cobradora | Agência Encarregada da Cobrança: "00000" |
| 23.3P | 106 | 106 | 001 | - | Alfa | Dígito Ag. Cobradora | Dígito Verificador da Agência Cobradora |
| 24.3P | 107 | 108 | 002 | - | Num | Espécie de Título | Espécie de Título: '01' CH Cheque, '02' DM Duplicata Mercantil, '04' DS Duplicata de Serviço, '06' DR Duplicata Rural, '07' LC Letra de Câmbio, '12' NP Nota Promissória, '17' RC Recibo, '19' AP Apólice de Seguro, '20' CHS Cheque Sem Fundo, '21' CC Cartão de Crédito, '31' CCB Cédula de Crédito Bancário, '32' BDP Boleto de Proposta, '98' Outros |
| 25.3P | 109 | 109 | 001 | - | Alfa | Aceite | Identificação de Título Aceito/Não Aceito: 'S' Aceito, 'N' Não Aceito |
| 26.3P | 110 | 117 | 008 | - | Num | Data Emissão | Data de Emissão do Título (DDMMAAAA) |
| 27.3P | 118 | 118 | 001 | - | Num | Cód. Juros Mora | Código do Juros de Mora: '1' Valor por Dia, '2' Taxa Mensal, '0' Isento |
| 28.3P | 119 | 126 | 008 | - | Num | Data Juros Mora | Data do Juros de Mora (DDMMAAAA) |
| 29.3P | 127 | 141 | 013 | 02 | Num | Valor Juros Mora | Valor do Juros de Mora por Dia/Taxa (13 bytes com 2 decimais conforme layout Sicoob) |
| 30.3P | 142 | 142 | 001 | - | Num | Cód. Desconto 1 | Código do Desconto 1: '0' Sem Desconto, '1' Valor Fixo, '2' Percentual |
| 31.3P | 143 | 150 | 008 | - | Num | Data Desconto 1 | Data do Desconto 1 (DDMMAAAA) |
| 32.3P | 151 | 165 | 013 | 02 | Num | Valor Desconto 1 | Valor/Percentual do Desconto 1 (13 bytes com 2 decimais conforme layout Sicoob) |
| 33.3P | 166 | 180 | 013 | 02 | Num | Valor IOF | Valor do IOF a ser Recolhido (13 bytes com 2 decimais conforme layout Sicoob) |
| 34.3P | 181 | 195 | 013 | 02 | Num | Valor Abatimento | Valor do Abatimento (13 bytes com 2 decimais conforme layout Sicoob) |
| 35.3P | 196 | 220 | 025 | - | Alfa | Uso Empresa Beneficiário | Campo destinado para uso do Beneficiário para identificação do Título. |
| 36.3P | 221 | 221 | 001 | - | Num | Cód. Protesto | Código para Protesto: '1' Protestar Dias Corridos, '2' Protestar Dias Úteis, '3' Não Protestar, '9' Cancelamento Protesto Automático |
| 37.3P | 222 | 223 | 002 | - | Num | Número Dias Protesto | Número de Dias para Protesto |
| 38.3P | 224 | 224 | 001 | - | Num | Cód. Baixa Devolução | Código para Baixa/Devolução: '0' conforme layout Sicoob |
| 39.3P | 225 | 227 | 003 | - | Alfa | Número Dias Baixa Devolução | Número de Dias para Baixa/Devolução: Preencher com espaços em branco conforme layout Sicoob |
| 40.3P | 228 | 229 | 002 | - | Num | Código Moeda | Código da Moeda: '09' Real |
| 41.3P | 230 | 239 | 010 | - | Num | Número do Contrato | Número do Contrato de Operação de Crédito (10 bytes conforme layout Sicoob) |
| 42.3P | 240 | 240 | 001 | - | Alfa | CNAB | Uso Exclusivo FEBRABAN/CNAB: Preencher com espaços em branco |

---

### REGISTRO DETALHE SEGMENTO Q (Registro Tipo 3, Segmento Q)

| SEQ | Posição De | Posição Até | Nº Dig | Nº Dec | Form | Campo | Descrição / Conteúdo |
|-----|------------|-------------|--------|--------|------|-------|---------------------|
| 01.3Q | 001 | 003 | 003 | - | Num | Banco | Código do Banco na Compensação: "756" |
| 02.3Q | 004 | 007 | 004 | - | Num | Lote | Número seqüencial para identificar univocamente um lote de serviço. Preencher com '0001' para o primeiro lote do arquivo. Para os demais: número do lote anterior acrescido de 1. |
| 03.3Q | 008 | 008 | 001 | - | Num | Registro | Tipo de Registro: "3" |
| 04.3Q | 009 | 013 | 005 | - | Num | N° do Registro | Nº Sequencial do Registro no Lote: Número adotado para identificar a sequência de registros encaminhados no lote. Preencher com '00001' para o primeiro segmento P do lote do arquivo. Para os demais: número do registro anterior acrescido de 1. (Exemplo: P="00001", Q="00002") |
| 05.3Q | 014 | 014 | 001 | - | Alfa | Segmento | Cód. Segmento do Registro Detalhe: "Q" |
| 06.3Q | 015 | 015 | 001 | - | Alfa | CNAB | Uso Exclusivo FEBRABAN/CNAB: Preencher com espaços em branco |
| 07.3Q | 016 | 017 | 002 | - | Num | Cód. Mov. | Código de Movimento Remessa: '01' = Entrada de Títulos, '02' = Solicitação de Baixa, '06' = Prorrogação de Vencimento, '09' = Protestar, '10' = Desistência do Protesto e Baixar Título, '11' = Desistência do Protesto e manter em carteira, '31' = Alterações de outros dados |
| 08.3Q | 018 | 018 | 001 | - | Num | Tipo Inscrição Pagador | Tipo de Inscrição Pagador: '1' = CPF, '2' = CGC / CNPJ |
| 09.3Q | 019 | 033 | 015 | - | Num | Número Inscrição | Número de Inscrição (CPF/CNPJ do Pagador) |
| 10.3Q | 034 | 073 | 040 | - | Alfa | Nome | Nome (do Pagador) |
| 11.3Q | 074 | 113 | 040 | - | Alfa | Endereço | Endereço (do Pagador) |
| 12.3Q | 114 | 128 | 015 | - | Alfa | Bairro | Bairro (do Pagador) |
| 13.3Q | 129 | 133 | 005 | - | Num | CEP | CEP (do Pagador) |
| 14.3Q | 134 | 136 | 003 | - | Num | Sufixo do CEP | Sufixo do CEP (do Pagador) |
| 15.3Q | 137 | 151 | 015 | - | Alfa | Cidade | Cidade (do Pagador) |
| 16.3Q | 152 | 153 | 002 | - | Alfa | UF | UF - Unidade da Federação (do Pagador) |
| 17.3Q | 154 | 154 | 001 | - | Num | Tipo Inscrição Sacador Avalista | Tipo de Inscrição Sacador Avalista: '1' = CPF, '2' = CGC / CNPJ |
| 18.3Q | 155 | 169 | 015 | - | Num | Número Inscrição | Número de Inscrição (CPF/CNPJ do Sacador/Avalista) |
| 19.3Q | 170 | 209 | 040 | - | Alfa | Nome do Sacador/Avalista | Nome do Sacador/Avalista |
| 20.3Q | 210 | 212 | 003 | - | Num | Cód. Bco. Corresp. na Compensação | Cód. Bco. Corresp. na Compensação: "000" se o Beneficiário não tiver contratado a opção Banco Correspondente com o Sicoob. "001" (Banco do Brasil) ou "237" (Banco Bradesco) se o Beneficiário tiver contratado a opção e a emissão for pelo Sicoob (vide SEQ 17.3.P do Segmento P) |
| 21.3Q | 213 | 232 | 020 | - | Alfa | Nosso Nº no Banco Correspondente | Nosso Nº no Banco Correspondente: Preencher com "000" apenas quando o campo anterior indicar uso de Banco Correspondente. Campo alinhado à esquerda da posição 213 até 219 |
| 22.3Q | 233 | 240 | 008 | - | Alfa | CNAB | Uso Exclusivo FEBRABAN/CNAB |

---

### REGISTRO DETALHE SEGMENTO R (Registro Tipo 3, Segmento R)

| SEQ | Posição De | Posição Até | Nº Dig | Nº Dec | Form | Campo | Descrição / Conteúdo |
|-----|------------|-------------|--------|--------|------|-------|---------------------|
| 01.3R | 001 | 003 | 003 | - | Num | Banco | Código do Banco na Compensação: "756" |
| 02.3R | 004 | 007 | 004 | - | Num | Lote | Número seqüencial para identificar univocamente um lote de serviço. Preencher com '0001' para o primeiro lote do arquivo. Para os demais: número do lote anterior acrescido de 1. |
| 03.3R | 008 | 008 | 001 | - | Num | Registro | Tipo de Registro: "3" |
| 04.3R | 009 | 013 | 005 | - | Num | N° do Registro | Nº Sequencial do Registro no Lote: Número adotado para identificar a sequência de registros encaminhados no lote. Preencher com '00001' para o primeiro segmento P do lote do arquivo. Para os demais: número do registro anterior acrescido de 1. (Exemplo: P="00001", Q="00002", R="00003") |
| 05.3R | 014 | 014 | 001 | - | Alfa | Segmento | Cód. Segmento do Registro Detalhe: "R" |
| 06.3R | 015 | 015 | 001 | - | Alfa | CNAB | Uso Exclusivo FEBRABAN/CNAB: Preencher com espaços em branco |
| 07.3R | 016 | 017 | 002 | - | Num | Cód. Mov. | Código de Movimento Remessa: '01' = Entrada de Títulos, '02' = Solicitação de Baixa, '06' = Prorrogação de Vencimento, '09' = Instrução para Protestar, '10' = Desistência do Protesto e Baixar Título, '11' = Desistência do Protesto e manter em carteira, '31' = Alterações de outros dados |
| 08.3R | 018 | 018 | 001 | - | Num | Cód. Desconto 2 | Código do Desconto 2: '0' = Não Conceder, '1' = Valor Fixo, '2' = Percentual |
| 09.3R | 019 | 026 | 008 | - | Num | Data Desconto 2 | Data do Desconto 2 (DDMMAAAA) |
| 10.3R | 027 | 041 | 013 | 02 | Num | Valor Desconto 2 | Valor/Percentual do Desconto 2 (13 bytes com 2 decimais conforme layout Sicoob) |
| 11.3R | 042 | 042 | 001 | - | Num | Cód. Desconto 3 | Código do Desconto 3: '0' = Não Conceder, '1' = Valor Fixo, '2' = Percentual |
| 12.3R | 043 | 050 | 008 | - | Num | Data Desconto 3 | Data do Desconto 3 (DDMMAAAA): "00000000" |
| 13.3R | 051 | 065 | 013 | 02 | Num | Valor Desconto 3 | Valor/Percentual do Desconto 3 (13 bytes com 2 decimais conforme layout Sicoob) |
| 14.3R | 066 | 066 | 001 | - | Num | Cód. Multa | Código da Multa: '0' = Isento, '1' = Valor Fixo, '2' = Percentual |
| 15.3R | 067 | 074 | 008 | - | Num | Data Multa | Data da Multa (DDMMAAAA): preencher com Data de Vencimento do Título |
| 16.3R | 075 | 089 | 013 | 02 | Num | Valor Multa | Valor/Percentual da Multa (13 bytes com 2 decimais conforme layout Sicoob) |
| 17.3R | 090 | 099 | 010 | - | Alfa | Informação ao Pagador | Informação ao Pagador: Preencher com espaços em branco |
| 18.3R | 100 | 139 | 040 | - | Alfa | Mensagem 3 | Mensagem 3: Texto para impressão no boleto |
| 19.3R | 140 | 179 | 040 | - | Alfa | Mensagem 4 | Mensagem 4: Texto para impressão no boleto |
| 20.3R | 180 | 199 | 020 | - | Alfa | CNAB | Uso Exclusivo FEBRABAN/CNAB: Preencher com espaços em branco |
| 21.3R | 200 | 207 | 008 | - | Num | Código Ocorrência Pagador | Código de Ocorrência do Pagador: "00000000" |
| 22.3R | 208 | 210 | 003 | - | Num | Banco | Cód. do Banco na Conta do Débito: "000" |
| 23.3R | 211 | 215 | 005 | - | Num | Agência | Código da Agência do Débito: "00000" |
| 24.3R | 216 | 216 | 001 | - | Alfa | Dígito Verificador da Agência | Dígito Verificador da Agência do Débito: Preencher com espaço |
| 25.3R | 217 | 228 | 012 | - | Num | Conta Corrente | Conta Corrente para Débito: "000000000000" |
| 26.3R | 229 | 229 | 001 | - | Alfa | DV | Dígito Verificador da Conta do Débito: Preencher com espaço |
| 27.3R | 230 | 230 | 001 | - | Alfa | DV | Dígito Verificador Ag/Conta do Débito: Preencher com espaço |
| 28.3R | 231 | 231 | 001 | - | Num | Ident. da Emissão do Aviso Déb. | Aviso para Débito Automático: "0" |
| 29.3R | 232 | 240 | 009 | - | Alfa | CNAB | Uso Exclusivo FEBRABAN/CNAB: Preencher com espaços em branco |

---

### REGISTRO DETALHE SEGMENTO S (Registro Tipo 3, Segmento S)

| SEQ | Posição De | Posição Até | Nº Dig | Nº Dec | Form | Campo | Descrição / Conteúdo |
|-----|------------|-------------|--------|--------|------|-------|---------------------|
| 01.3S | 001 | 003 | 003 | - | Num | Banco | Código do Banco na Compensação: "756" |
| 02.3S | 004 | 007 | 004 | - | Num | Controle / Lote | Lote de Serviço: Número seqüencial para identificar univocamente um lote de serviço. Criado e controlado pelo responsável pela geração magnética dos dados contidos no arquivo. Preencher com '0001' para o primeiro lote do arquivo. Para os demais: número do lote anterior acrescido de 1. O número não poderá ser repetido dentro do arquivo. |
| 03.3S | 008 | 008 | 001 | - | Num | Registro | Tipo de Registro: "3" |
| 04.3S | 009 | 013 | 005 | - | Num | Nº do Registro | Nº Sequencial do Registro no Lote: Número adotado para identificar a sequência de registros encaminhados no lote. Preencher com '00001' para o primeiro segmento P do lote do arquivo. Para os demais: número do registro anterior acrescido de 1. (Exemplo: P="00001", Q="00002", R="00003", S="00004") |
| 05.3S | 014 | 014 | 001 | - | Alfa | Serviço / Segmento | Cód. Segmento do Registro Detalhe: "S" |
| 06.3S | 015 | 015 | 001 | - | Alfa | Serviço / CNAB | Uso Exclusivo FEBRABAN/CNAB: Preencher com espaços em branco |
| 07.3S | 016 | 017 | 002 | - | Num | Serviço / Cód. Mov. | Código de Movimento Remessa: '01' = Entrada de Títulos, '02' = Solicitação de Baixa, '06' = Prorrogação de Vencimento, '09' = Instrução para Protestar, '10' = Desistência do Protesto e Baixar Título, '11' = Desistência do Protesto e manter em carteira, '31' = Alterações de outros dados |
| 08.3S | 018 | 018 | 001 | - | Num | Tipo de Impressão | Tipo de Impressão: '1' = Frente do Bloqueto, '2' = Verso do Bloqueto, '3' = Corpo de Instruções da Ficha de Compensação do Boleto. Os tipos de impressão 1 e 2 não são utilizadas. |
| 09.3S | 019 | 058 | 040 | - | Alfa | Informação 5 | Mensagem 5: Texto de observações destinado ao envio de mensagens livres, a serem impressas no campo de instruções da ficha de compensação do bloqueto. As mensagens 5 à 9 prevalecem sobre as anteriores. |
| 10.3S | 059 | 098 | 040 | - | Alfa | Informação 6 | Mensagem 6: Texto de observações destinado ao envio de mensagens livres, a serem impressas no campo de instruções da ficha de compensação do bloqueto. As mensagens 5 à 9 prevalecem sobre as anteriores. |
| 11.3S | 099 | 138 | 040 | - | Alfa | Informação 7 | Mensagem 7: Texto de observações destinado ao envio de mensagens livres, a serem impressas no campo de instruções da ficha de compensação do bloqueto. As mensagens 5 à 9 prevalecem sobre as anteriores. |
| 12.3S | 139 | 178 | 040 | - | Alfa | Informação 8 | Mensagem 8: Texto de observações destinado ao envio de mensagens livres, a serem impressas no campo de instruções da ficha de compensação do bloqueto. As mensagens 5 à 9 prevalecem sobre as anteriores. |
| 13.3S | 179 | 218 | 040 | - | Alfa | Informação 9 | Mensagem 9: Texto de observações destinado ao envio de mensagens livres, a serem impressas no campo de instruções da ficha de compensação do bloqueto. As mensagens 5 à 9 prevalecem sobre as anteriores. |
| 14.3S | 219 | 240 | 022 | - | Alfa | CNAB | Uso Exclusivo FEBRABAN/CNAB: Preencher com espaços em branco |

---

### REGISTRO TRAILLER DO LOTE (Registro Tipo 5)

| SEQ | Posição De | Posição Até | Nº Dig | Nº Dec | Form | Campo | Descrição / Conteúdo |
|-----|------------|-------------|--------|--------|------|-------|---------------------|
| 01.5 | 001 | 003 | 003 | - | Num | Banco | Código do Banco na Compensação: "756" |
| 02.5 | 004 | 007 | 004 | - | Num | Lote | Número sequencial para identificar univocamente um lote de serviço. Criado e controlado pelo responsável pela geração magnética dos dados contidos no arquivo. Preencher com '0001' para o primeiro lote do arquivo. Para os demais: número do lote anterior acrescido de 1. O número não poderá ser repetido dentro do arquivo. |
| 03.5 | 008 | 008 | 001 | - | Num | Registro | Tipo de Registro: "5" |
| 04.5 | 009 | 017 | 009 | - | Alfa | CNAB | Uso Exclusivo FEBRABAN/CNAB: Preencher com espaços em branco |
| 05.5 | 018 | 023 | 006 | - | Num | Qtde de Registros | Quantidade de Registros no Lote |
| 06.5 | 024 | 029 | 006 | - | Num | Totais - Qtde. de Títulos | Totalização da Cobrança Simples - Quantidade de Títulos em Cobrança |
| 07.5 | 030 | 046 | 015 | 02 | Num | Totais - Valor dos Títulos | Totalização da Cobrança Simples - Valor Total dos Títulos em Carteiras |
| 08.5 | 047 | 052 | 006 | - | Num | Totais - Qtde. de Títulos | Totalização da Cobrança Vinculada - Quantidade de Títulos em Cobrança |
| 09.5 | 053 | 069 | 015 | 02 | Num | Totais - Valor dos Títulos | Totalização da Cobrança Vinculada - Valor Total dos Títulos em Carteiras |
| 10.5 | 070 | 075 | 006 | - | Num | Totais - Qtde. de Títulos | Totalização da Cobrança Caucionada - Quantidade de Títulos em Cobrança |
| 11.5 | 076 | 092 | 015 | 02 | Num | Totais - Valor dos Títulos | Totalização da Cobrança Caucionada - Valor Total dos Títulos em Carteiras |
| 12.5 | 093 | 098 | 006 | - | Num | Totais - Qtde. de Títulos | Totalização da Cobrança Descontada - Quantidade de Títulos em Cobrança |
| 13.5 | 099 | 115 | 015 | 02 | Num | Totais - Valor dos Títulos | Totalização da Cobrança Descontada - Valor Total dos Títulos em Carteiras |
| 14.5 | 116 | 123 | 008 | - | Alfa | N. do Aviso | Número do Aviso de Lançamento: Preencher com espaços em branco |
| 15.5 | 124 | 240 | 117 | - | Alfa | CNAB | Uso Exclusivo FEBRABAN/CNAB: Preencher com espaços em branco |

---

### REGISTRO TRAILLER DO ARQUIVO (Registro Tipo 9)

| SEQ | Posição De | Posição Até | Nº Dig | Nº Dec | Form | Campo | Descrição / Conteúdo |
|-----|------------|-------------|--------|--------|------|-------|---------------------|
| 01.9 | 001 | 003 | 003 | - | Num | Banco | Código do Banco na Compensação: "756" |
| 02.9 | 004 | 007 | 004 | - | Num | Controle - Lote | Preencher com '9999' |
| 03.9 | 008 | 008 | 001 | - | Num | Controle - Registro | Tipo de Registro: "9" |
| 04.9 | 009 | 017 | 009 | - | Alfa | CNAB | Uso Exclusivo FEBRABAN/CNAB: Preencher com espaços em branco |
| 05.9 | 018 | 023 | 006 | - | Num | Totais - Qtde. de Lotes | Quantidade de Lotes do Arquivo |
| 06.9 | 024 | 029 | 006 | - | Num | Totais - Qtde. de Registros | Quantidade de Registros do Arquivo |
| 07.9 | 030 | 035 | 006 | - | Num | Totais - Qtde de Contas | Qtde de Contas p/ Conc. (Lotes): "000000" |
| 08.9 | 036 | 240 | 205 | - | Alfa | CNAB | Uso Exclusivo FEBRABAN/CNAB: Preencher com espaços em branco |

---

## 📋 Variáveis de Ambiente Necessárias

```env
# Banco padrão
BANCO_CODIGO=756

# Configurações Sicoob (Fallback)
# NOTA: Esses dados podem ser preenchidos no formulário "Dados da Empresa" (frontend)
# Se não estiverem no banco, o sistema usa esses valores do .env como fallback
SICOOB_CARTEIRA=1                    # 1 dígito (1 ou 3)
SICOOB_COOPERATIVA=3042              # 4 dígitos (código da cooperativa)
SICOOB_CODIGO_CLIENTE=0002317354     # 10 dígitos (código do beneficiário)
SICOOB_MODALIDADE=01                 # 2 dígitos (01 = Simples com registro)
```

**IMPORTANTE:**
- **Dados da empresa** (CNPJ, nome, agência, conta, etc.) **NÃO devem estar no .env**
- Esses dados **DEVEM ser preenchidos no formulário** (frontend) e salvos no banco de dados
- Se os dados da empresa não estiverem no banco, o sistema retornará erro ao gerar remessas CNAB
- **Dados do Sicoob** (cooperativa, código do cliente, modalidade, carteira) **podem ser preenchidos no formulário "Dados da Empresa"**
- Se não estiverem no banco, o sistema usa os valores do `.env` como fallback
- **Prioridade**: Banco de Dados > .env > Valores padrão

---

## 🔍 Observações Importantes

1. **Código do Cliente**: 
   - Para cálculo do nosso número: usa **10 dígitos** completos
   - Para campo livre do código de barras: usa **últimos 7 dígitos**

2. **Nosso Número**:
   - Formato para exibição: `NNNNNNN-D` (7 dígitos + hífen + 1 DV)
   - Formato para código de barras: `NNNNNNND` (8 dígitos sem hífen)
   - **Geração**: O nosso número é gerado **automaticamente apenas quando o arquivo CNAB (remessa) é gerado**
   - **Regra**: O nosso número não é gerado ao criar o boleto, apenas quando a remessa CNAB é processada
   - **Validação**: Se tentar gerar código de barras sem nosso número, o sistema lança erro informando que o nosso número só é gerado durante a geração do CNAB

3. **Fator de Vencimento**:
   - Implementação automática da mudança de data base em 22/02/2025
   - Não requer intervenção manual

4. **Validações**:
   - CPF/CNPJ validado em múltiplas camadas (DTO + Service)
   - Validação de dados da empresa antes de gerar remessa CNAB

5. **Cálculo de Datas de Parcelas**:
   - **Fórmula corrigida**: Cálculo seguro de datas de vencimento para parcelas mensais
   - **Tratamento de múltiplos de 12 meses**: Quando `mesAlvo % 12 === 0`, retorna Dezembro (mês 11) do ano seguinte
   - **Incremento de ano**: `anoFinal = anoBase + Math.floor(mesAlvo / 12)` garante incremento correto do ano
   - **Exemplo**: Contrato iniciado em Janeiro (mês 0), parcela 12 → Dezembro (mês 11) do ano seguinte
   - **Dia do vencimento**: Mantém o dia da data minuta, ajustando para o último dia do mês se necessário

6. **Status de Contratos**:
   - **Status "inadimplente"**: Contratos são automaticamente marcados como inadimplentes quando possuem boletos vencidos há mais de 7 dias
   - **Atualização automática**: O status é verificado e atualizado automaticamente ao buscar contratos
   - **Validação no banco**: O CHECK constraint da tabela `contratos` inclui `'inadimplente'` como status válido

7. **Geração Manual de Boletos**:
   - **Endpoint**: `POST /boletos/gerar-manualmente`
   - **Filtros disponíveis**:
     - Por contrato específico (`contrato_id`)
     - Por múltiplos contratos (`contrato_ids`)
     - Por mês/ano (`mes`, `ano`)
     - Por intervalo de datas (`data_vencimento_inicio`, `data_vencimento_fim`)
   - **Comportamento**: Gera boletos para parcelas que correspondem aos filtros especificados
   - **Cálculo de datas**: Usa a mesma lógica corrigida de cálculo de datas de parcelas

---

## ✅ Status

- ✅ Cálculo do nosso número com constante 3197 (iteração de trás para frente)
- ✅ Fator de vencimento com data base dinâmica
- ✅ Código de barras com campo livre correto
- ✅ Linha digitável formatada corretamente
- ✅ DVs calculados conforme especificação
- ✅ Validação de CPF/CNPJ integrada
- ✅ Estrutura extensível para outros bancos
- ✅ Geração do nosso número apenas durante criação de remessa CNAB
- ✅ Cálculo correto de datas de parcelas (tratamento de múltiplos de 12 meses)
- ✅ Status "inadimplente" automático para contratos com boletos vencidos
- ✅ Geração manual de boletos com múltiplos filtros
- ✅ **Formatação correta da conta corrente (12 dígitos) - Corrigido em 2026**

---

## 🔧 Ajustes e Correções Realizadas

### Correção da Formatação da Conta Corrente (2026)

**Problema identificado:**
- A conta corrente estava sendo formatada com 13 dígitos em vez de 12 dígitos conforme especificação do Sicoob
- Isso causava rejeição do arquivo CNAB pelo banco

**Correção implementada:**
- Ajustada a formatação da conta corrente em todos os registros (Header Arquivo, Header Lote, Segmento P)
- A conta corrente agora é formatada com exatamente 12 dígitos:
  - Remove caracteres não numéricos
  - Limita a 12 dígitos (corta se tiver mais)
  - Preenche com zeros à esquerda se tiver menos de 12 dígitos

**Arquivos modificados:**
- `backend/src/cnab/remessa/geradores/sicoob-gerador.ts`
  - Método `gerarHeaderArquivo()`: Conta corrente formatada com 12 dígitos
  - Método `gerarHeaderLote()`: Conta corrente formatada com 12 dígitos
  - Método `gerarSegmentoP()`: Conta corrente formatada com 12 dígitos

**Especificação:**
- Header Arquivo: Posições 59-70 (12 dígitos)
- Header Lote: Posições 60-71 (12 dígitos)
- Segmento P: Posições 24-35 (12 dígitos)

**Nota importante:**
- O dígito verificador da conta deve estar em campo separado (`digitoConta`)
- A conta corrente deve conter apenas os dígitos numéricos, sem o dígito verificador

---

### Correção do Uso da Cooperativa (2026)

**Problema identificado:**
- O campo "Agência" (posições 53-57 do Header Arquivo, 54-58 do Header Lote, 18-22 do Segmento P) estava usando `agencia` quando deveria usar `codigoCooperativa`
- Segundo a especificação do Sicoob, esse campo deve conter o "Prefixo da Cooperativa" (5 dígitos)
- A cooperativa informada (0001) não estava sendo formatada corretamente
- A formatação estava adicionando zero à esquerda (0001 → 00001) quando deveria adicionar zero à direita (0001 → 00010)

**Correção implementada:**
- Ajustada a lógica para usar `codigoCooperativa` em vez de `agencia` nos campos de "Prefixo da Cooperativa"
- **Nova regra de formatação para 5 dígitos:**
  - Se tiver 4 dígitos, adiciona zero à direita: `0001` → `00010`
  - Se tiver menos de 4, preenche à esquerda até 4, depois adiciona zero à direita: `1` → `00010`
  - Se tiver 5 ou mais, corta para 5 dígitos: `12345` → `12345`
- Criada função auxiliar `formatarCooperativa()` para centralizar a lógica de formatação

**Arquivos modificados:**
- `backend/src/cnab/remessa/geradores/sicoob-gerador.ts`
  - Método `formatarCooperativa()`: Nova função auxiliar para formatar cooperativa para 5 dígitos
  - Método `gerarHeaderArquivo()`: Usa `formatarCooperativa()` para formatar codigoCooperativa
  - Método `gerarHeaderLote()`: Usa `formatarCooperativa()` para formatar codigoCooperativa
  - Método `gerarSegmentoP()`: Usa `formatarCooperativa()` para formatar codigoCooperativa

**Especificação:**
- Header Arquivo: Posições 53-57 (5 dígitos - Prefixo da Cooperativa)
- Header Lote: Posições 54-58 (5 dígitos - Prefixo da Cooperativa)
- Segmento P: Posições 18-22 (5 dígitos - Prefixo da Cooperativa)

**Exemplos de formatação:**
- `0001` (4 dígitos) → `00010` (5 dígitos, zero à direita)
- `3042` (4 dígitos) → `30420` (5 dígitos, zero à direita)
- `1` (1 dígito) → `00010` (preenche à esquerda até 4, depois adiciona zero à direita)
- `12345` (5 dígitos) → `12345` (mantém como está)

---

### Correção da Formatação do CNPJ/Número de Inscrição (2026)

**Problema identificado:**
- O número de inscrição (CNPJ) não estava sendo usado corretamente, aparecendo como zeros no arquivo CNAB
- O tamanho do campo estava incorreto em alguns registros
- Não havia validação para garantir que o CNPJ não estivesse vazio antes de formatar

**Correção implementada:**
- Ajustada a formatação do número de inscrição para garantir que o CNPJ seja usado corretamente
- Header Arquivo: 14 dígitos (posições 19-32)
- Header Lote: 15 dígitos (posições 19-33) - CNPJ com zero à esquerda se necessário
- **Adicionada validação**: O sistema agora lança erro se o CNPJ/CPF estiver vazio antes de gerar o arquivo CNAB
- **Melhorada a lógica de formatação**: O CNPJ é limpo (remove formatação) antes de ser formatado para o tamanho correto

**Arquivos modificados:**
- `backend/src/cnab/remessa/geradores/sicoob-gerador.ts`
  - Método `gerarHeaderArquivo()`: Número de inscrição formatado com 14 dígitos + validação
  - Método `gerarHeaderLote()`: Número de inscrição formatado com 15 dígitos + validação

**Especificação:**
- Header Arquivo: Posições 19-32 (14 dígitos)
- Header Lote: Posições 19-33 (15 dígitos)

**Validação:**
- Se o CNPJ/CPF estiver vazio ou null, o sistema lança `BadRequestException` com mensagem: "Número de inscrição (CNPJ/CPF) da empresa não pode estar vazio"

---

### Correção Adicional da Conta Corrente (2026)

**Problema identificado:**
- A conta corrente poderia estar sendo formatada incorretamente se incluísse o dígito verificador
- Não havia garantia explícita de que o dígito verificador não seria incluído na conta corrente

**Correção implementada:**
- Melhorada a lógica de formatação da conta corrente para garantir que apenas os dígitos numéricos sejam usados
- Adicionado comentário explícito: "NÃO incluir o dígito verificador na conta corrente"
- A conta corrente é limpa (remove caracteres não numéricos) antes de ser formatada para 12 dígitos

**Arquivos modificados:**
- `backend/src/cnab/remessa/geradores/sicoob-gerador.ts`
  - Método `gerarHeaderArquivo()`: Conta corrente formatada com validação explícita
  - Método `gerarHeaderLote()`: Conta corrente formatada com validação explícita
  - Método `gerarSegmentoP()`: Conta corrente formatada com validação explícita

**Especificação:**
- Header Arquivo: Posições 59-70 (12 dígitos) + Posição 71 (1 dígito - DV separado)
- Header Lote: Posições 60-71 (12 dígitos) + Posição 72 (1 dígito - DV separado)
- Segmento P: Posições 24-35 (12 dígitos) + Posição 36 (1 dígito - DV separado)

