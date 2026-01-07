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
2. Alinhar constante 3197 repetida de trás para frente
3. Multiplicar cada dígito pelo correspondente da constante
4. Somar resultados
5. Calcular módulo 11
6. Se resto = 0 ou 1, DV = 0; caso contrário, DV = 11 - resto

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

## 📋 Variáveis de Ambiente Necessárias

```env
# Banco padrão
BANCO_CODIGO=756

# Configurações Sicoob - Obrigatórias
SICOOB_CARTEIRA=1                    # 1 dígito (1 ou 3)
SICOOB_COOPERATIVA=0001              # 4 dígitos
SICOOB_CODIGO_CLIENTE=0000000001     # 10 dígitos (para nosso número)
SICOOB_MODALIDADE=01                 # 2 dígitos

# Configurações Sicoob - Opcionais
SICOOB_CONTA_CORRENTE=000000000      # 9 dígitos (usado em alguns cálculos)
SICOOB_AGENCIA=00000                 # 5 dígitos
SICOOB_DIGITO_AGENCIA=               # 1 dígito
SICOOB_DIGITO_CONTA=                 # 1 dígito

# Dados da empresa (para CNAB)
EMPRESA_TIPO_INSCRICAO=2             # 1=CPF, 2=CNPJ
EMPRESA_NUMERO_INSCRICAO=12345678000190
EMPRESA_CODIGO_TRANSMISSAO=00000000000000000000
EMPRESA_NOME=EMPRESA LTDA
```

---

## 🔍 Observações Importantes

1. **Código do Cliente**: 
   - Para cálculo do nosso número: usa **10 dígitos** completos
   - Para campo livre do código de barras: usa **últimos 7 dígitos**

2. **Nosso Número**:
   - Formato para exibição: `NNNNNNN-D` (7 dígitos + hífen + 1 DV)
   - Formato para código de barras: `NNNNNNND` (8 dígitos sem hífen)

3. **Fator de Vencimento**:
   - Implementação automática da mudança de data base em 22/02/2025
   - Não requer intervenção manual

4. **Validações**:
   - CPF/CNPJ validado em múltiplas camadas (DTO + Service)
   - Validação de dados da empresa antes de gerar remessa CNAB

---

## ✅ Status

- ✅ Cálculo do nosso número com constante 3197
- ✅ Fator de vencimento com data base dinâmica
- ✅ Código de barras com campo livre correto
- ✅ Linha digitável formatada corretamente
- ✅ DVs calculados conforme especificação
- ✅ Validação de CPF/CNPJ integrada
- ✅ Estrutura extensível para outros bancos

