# Fase 7: Sumário da Implementação CNAB

## 📋 Visão Geral

A Fase 7 implementa o módulo completo de CNAB (Convenção Nacional de Bancos) para geração de remessas e processamento de retornos bancários, seguindo o padrão **CNAB 240** do **Sicoob**.

## ⚠️ Sobre o Validador de CPF/CNPJ

O validador de CPF/CNPJ foi criado em `backend/src/common/validators/cpf-cnpj.validator.ts`, mas **ainda não está integrado** aos outros módulos. Atualmente:

- ✅ **Criado e funcional**: Valida CPF e CNPJ com dígitos verificadores
- ❌ **Não está sendo usado**: O `CreateClienteDto` ainda usa apenas validação de formato (regex)
- 📝 **Pronto para integração**: Pode ser usado em qualquer lugar do sistema

**Para integrar**, seria necessário:
1. Adicionar validação customizada no DTO usando `@Validate()` do class-validator
2. Ou usar o validador diretamente no service antes de inserir no banco

---

## 🔄 Resolução da Remessa, Lote e Retorno

### 📤 **REMASSA** - Geração do Arquivo CNAB 240

#### O que é uma Remessa?
Arquivo enviado ao banco contendo informações dos boletos que devem ser registrados para cobrança.

#### Estrutura do Arquivo de Remessa:

```
┌─────────────────────────────────────────────────────────┐
│ LINHA 1: Header Arquivo (Registro tipo 0)              │
│   - Informações da empresa e banco                      │
│   - Data/hora de geração                                │
│   - Número sequencial do arquivo                        │
└─────────────────────────────────────────────────────────┘
┌─────────────────────────────────────────────────────────┐
│ LINHA 2: Header Lote (Registro tipo 1)                 │
│   - Informações do lote (agrupamento de boletos)        │
│   - Número da remessa                                   │
│   - Dados da empresa                                    │
└─────────────────────────────────────────────────────────┘
┌─────────────────────────────────────────────────────────┐
│ LINHA 3: Segmento P - Boleto 1 (Registro tipo 3, P)    │
│   - Nosso número, valor, vencimento                      │
│   - Juros, descontos, código de barras                  │
└─────────────────────────────────────────────────────────┘
┌─────────────────────────────────────────────────────────┐
│ LINHA 4: Segmento Q - Cliente 1 (Registro tipo 3, Q)   │
│   - CPF/CNPJ, nome, endereço do sacado                  │
│   - Cidade, UF, CEP                                     │
└─────────────────────────────────────────────────────────┘
┌─────────────────────────────────────────────────────────┐
│ LINHA 5: Segmento P - Boleto 2                          │
│ LINHA 6: Segmento Q - Cliente 2                          │
│ ... (repetir para cada boleto)                          │
└─────────────────────────────────────────────────────────┘
┌─────────────────────────────────────────────────────────┐
│ LINHA N-1: Trailer Lote (Registro tipo 5)               │
│   - Quantidade de registros no lote                     │
│   - Soma dos valores dos títulos                        │
└─────────────────────────────────────────────────────────┘
┌─────────────────────────────────────────────────────────┐
│ LINHA N: Trailer Arquivo (Registro tipo 9)              │
│   - Quantidade de lotes no arquivo                      │
│   - Total de registros                                  │
└─────────────────────────────────────────────────────────┘
```

#### Fluxo de Geração:

1. **Validação** → Verifica se boletos estão prontos (status 'aberto', têm nosso número, etc.)
2. **Busca de Dados** → Obtém dados completos dos boletos e clientes
3. **Geração** → Cria cada linha do arquivo usando `SicoobGeradorRemessa`
4. **Formatação** → Garante que cada linha tenha exatamente 240 caracteres
5. **Persistência** → Salva arquivo em `remessas/ANO/MES/` e registra no banco

#### Exemplo Prático:

**Input:**
```json
POST /cnab/remessa/gerar
{
  "boleto_ids": [1, 2, 3]
}
```

**Processo:**
- Valida 3 boletos
- Gera arquivo com: Header (1 linha) + Header Lote (1 linha) + 3 boletos × 2 segmentos (6 linhas) + Trailers (2 linhas) = **10 linhas**

**Output:**
```json
{
  "remessaId": 1,
  "numeroRemessa": "REM20260115123456789",
  "arquivoPath": "remessas/2026/01/REM20260115123456789_20260115.txt",
  "quantidadeBoletos": 3
}
```

---

### 📦 **LOTE** - Agrupamento de Boletos

#### O que é um Lote?
Um lote é um agrupamento de boletos dentro de uma remessa. No CNAB 240:
- Uma remessa pode ter **múltiplos lotes**
- Cada lote tem seu próprio Header e Trailer
- Por enquanto, implementamos **1 lote por remessa** (padrão comum)

#### Estrutura de um Lote:

```
Header Lote (tipo 1)
  ↓
Segmento P (boleto 1)
Segmento Q (cliente 1)
Segmento P (boleto 2)
Segmento Q (cliente 2)
...
  ↓
Trailer Lote (tipo 5)
```

#### Informações do Lote:
- **Header Lote**: Número do lote, tipo de serviço (cobrança), dados da empresa
- **Trailer Lote**: Quantidade de registros, soma dos valores

#### Por que usar Lotes?
- Organização: Permite agrupar boletos por critério (ex: por cliente, por data)
- Controle: Facilita rastreamento e processamento
- Flexibilidade: Permite múltiplos lotes em uma única remessa

---

### 📥 **RETORNO** - Processamento do Arquivo do Banco

#### O que é um Retorno?
Arquivo enviado pelo banco informando o resultado do processamento dos boletos (pagamentos, rejeições, baixas).

#### Estrutura do Arquivo de Retorno:

```
┌─────────────────────────────────────────────────────────┐
│ LINHA 1: Header Arquivo (Registro tipo 0)              │
│   - Identifica o banco e data do retorno                │
└─────────────────────────────────────────────────────────┘
┌─────────────────────────────────────────────────────────┐
│ LINHA 2: Header Lote (Registro tipo 1)                 │
│   - Informações do lote processado                      │
└─────────────────────────────────────────────────────────┘
┌─────────────────────────────────────────────────────────┐
│ LINHA 3: Segmento T - Boleto 1 (Registro tipo 3, T)    │
│   - Nosso número, código de ocorrência                  │
│   - Data de pagamento, valor pago                       │
│   - Motivo de rejeição (se houver)                      │
└─────────────────────────────────────────────────────────┘
┌─────────────────────────────────────────────────────────┐
│ LINHA 4: Segmento T - Boleto 2                          │
│ ... (um segmento T para cada boleto)                    │
└─────────────────────────────────────────────────────────┘
┌─────────────────────────────────────────────────────────┐
│ LINHA N-1: Trailer Lote (Registro tipo 5)               │
│ LINHA N: Trailer Arquivo (Registro tipo 9)               │
└─────────────────────────────────────────────────────────┘
```

#### Fluxo de Processamento:

1. **Leitura** → Lê arquivo linha por linha
2. **Detecção** → Identifica banco pelo header (código 756 = Sicoob)
3. **Processamento** → Para cada segmento T:
   - Extrai nosso número
   - Identifica código de ocorrência:
     - `06` ou `17` = **Liquidado** (pagamento confirmado)
     - `09` = **Baixado** (título baixado)
     - Outros = **Rejeitado** (problema no processamento)
   - Extrai data de pagamento e valor (se liquidado)
   - Extrai motivo de rejeição (se rejeitado)
4. **Atualização** → Atualiza boletos no banco:
   - **Liquidado**: `status='liquidado'`, `data_pagamento`, `valor_pago`
   - **Rejeitado**: Atualiza `observacoes` com motivo
   - **Baixado**: `status='cancelado'`
5. **Persistência** → Registra retorno no banco

#### Exemplo Prático:

**Input:**
```json
POST /cnab/retorno/importar
{
  "arquivo_path": "retornos/2026/01/retorno_20260115.txt"
}
```

**Processo:**
- Lê arquivo com 10 boletos
- Processa 8 liquidados, 2 rejeitados
- Atualiza 8 boletos no banco

**Output:**
```json
{
  "retornoId": 1,
  "numeroRetorno": "RET20260115",
  "quantidadeBoletos": 10,
  "boletosLiquidados": 8,
  "boletosRejeitados": 2,
  "atualizados": 8,
  "naoEncontrados": 0,
  "erros": 0
}
```

---

## 🔗 Relacionamento Remessa → Retorno

### Ciclo Completo:

```
1. GERAR REMESSA
   ↓
   Arquivo criado: remessas/2026/01/REM20260115_001.txt
   Registro no banco: remessas_cnab (id=1)
   ↓
2. ENVIAR AO BANCO
   (processo manual/externo)
   ↓
3. BANCO PROCESSA
   (processo interno do banco)
   ↓
4. RECEBER RETORNO
   ↓
   Arquivo recebido: retornos/2026/01/retorno_20260115.txt
   Processamento automático
   ↓
5. ATUALIZAÇÃO AUTOMÁTICA
   Boletos atualizados no banco:
   - Status alterado
   - Data de pagamento registrada
   - Observações atualizadas
   ↓
6. REGISTRO DO RETORNO
   Registro no banco: retornos_cnab (id=1)
   Relacionamento opcional: remessa_id = 1
```

### Tabelas Relacionadas:

```
remessas_cnab (1) ──┐
                     │
                     ├──> remessa_boletos (N:N)
                     │
boletos (N) ─────────┘

retornos_cnab (1) ──> remessas_cnab (FK opcional)
```

---

## 📊 Resumo Técnico

### Remessa:
- **Formato**: CNAB 240 (240 caracteres por linha)
- **Encoding**: UTF-8 (compatível com ASCII)
- **Quebra de linha**: CRLF (`\r\n`)
- **Localização**: `remessas/ANO/MES/`
- **Validações**: Status, nosso número, código de barras

### Lote:
- **Estrutura**: Header + Segmentos + Trailer
- **Quantidade**: 1 lote por remessa (implementação atual)
- **Extensível**: Pode ter múltiplos lotes no futuro

### Retorno:
- **Formato**: CNAB 240 (mesmo padrão da remessa)
- **Processamento**: Automático por segmento T
- **Atualização**: Automática dos boletos
- **Códigos de ocorrência**: 06/17=liquidado, 09=baixado, outros=rejeitado

---

## ✅ Status da Implementação

- ✅ Models CNAB 240 completos
- ✅ Gerador de remessa Sicoob
- ✅ Processador de retorno Sicoob
- ✅ Validações completas
- ✅ Persistência no banco
- ✅ Endpoints funcionais
- ✅ Estrutura extensível
- ⚠️ Validador CPF/CNPJ criado mas não integrado

---

## 🎯 Próximos Passos (Opcional)

1. Integrar validador de CPF/CNPJ nos DTOs
2. Adicionar upload de arquivo via multipart/form-data
3. Implementar múltiplos lotes por remessa
4. Adicionar logs detalhados
5. Implementar outros bancos (seguindo mesmo padrão)
