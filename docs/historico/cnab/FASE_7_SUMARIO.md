# Fase 7: Sumário da Implementação CNAB

## 📋 Visão Geral

A Fase 7 implementa o módulo completo de CNAB (Convenção Nacional de Bancos) para geração de remessas e processamento de retornos bancários, seguindo o padrão **CNAB 240** do **Sicoob**.

## ✅ Sobre o Validador de CPF/CNPJ

O validador de CPF/CNPJ foi criado em `backend/src/common/validators/cpf-cnpj.validator.ts` e **está totalmente integrado** ao sistema:

- ✅ **Criado e funcional**: Valida CPF e CNPJ com dígitos verificadores
- ✅ **Integrado nos DTOs**: Usa decorators `@IsCPF()`, `@IsCNPJ()`, `@IsCPFouCNPJ()` do class-validator
- ✅ **Usado nos Services**: Validação adicional nos services de cadastro contratual
- ✅ **Usado no CNAB**: Valida CPF/CNPJ da empresa durante geração de remessa
- ✅ **Validação no DatabaseService**: Valida configuração da empresa na inicialização

**Onde está integrado**:
1. `CreateCadastroContratualDto` - usa `@IsCPFouCNPJ()`
2. `CreateCadastroSimplificadoDto` - usa `@IsCPFouCNPJ()`
3. `RemessaService` - valida CPF/CNPJ da empresa antes de gerar remessa
4. `DatabaseService` - valida configuração da empresa no .env na inicialização
5. Services de cadastro - validação adicional antes de inserir no banco

---

## 🔄 Resolução da Remessa, Lote e Retorno

### 📤 **REMASSA** - Geração do Arquivo CNAB 240

#### O que é uma Remessa?
Arquivo enviado ao banco contendo informações dos boletos que devem ser registrados para cobrança.

#### Estrutura do Arquivo de Remessa:

```mermaid
graph TD
    A[LINHA 1: Header Arquivo<br/>Registro tipo 0<br/>- Informações da empresa e banco<br/>- Data/hora de geração<br/>- Número sequencial do arquivo] --> B[LINHA 2: Header Lote<br/>Registro tipo 1<br/>- Informações do lote<br/>- Número da remessa<br/>- Dados da empresa]
    B --> C[LINHA 3: Segmento P - Boleto 1<br/>Registro tipo 3, P<br/>- Nosso número, valor, vencimento<br/>- Juros, descontos, código de barras]
    C --> D[LINHA 4: Segmento Q - Cliente 1<br/>Registro tipo 3, Q<br/>- CPF/CNPJ, nome, endereço<br/>- Cidade, UF, CEP]
    D --> E[LINHA 5: Segmento P - Boleto 2<br/>LINHA 6: Segmento Q - Cliente 2<br/>... repetir para cada boleto]
    E --> F[LINHA N-1: Trailer Lote<br/>Registro tipo 5<br/>- Quantidade de registros<br/>- Soma dos valores]
    F --> G[LINHA N: Trailer Arquivo<br/>Registro tipo 9<br/>- Quantidade de lotes<br/>- Total de registros]
    
    style A fill:#e1f5ff
    style B fill:#d1e5ff
    style C fill:#ffe1f5
    style D fill:#f5ffe1
    style E fill:#fff4e1
    style F fill:#f5e1ff
    style G fill:#ffe1e1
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
  "quantidadeBoletos": 3,
  "conteudo": "75600000..."  // Conteúdo completo do arquivo CNAB 240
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

```mermaid
graph TD
    A[Header Lote<br/>tipo 1] --> B[Segmento P<br/>boleto 1]
    B --> C[Segmento Q<br/>cliente 1]
    C --> D[Segmento P<br/>boleto 2]
    D --> E[Segmento Q<br/>cliente 2]
    E --> F[... mais boletos]
    F --> G[Trailer Lote<br/>tipo 5]
    
    style A fill:#4a90e2,color:#fff
    style G fill:#e74c3c,color:#fff
    style B fill:#50c878
    style C fill:#f5a623
    style D fill:#50c878
    style E fill:#f5a623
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

```mermaid
graph TD
    A[LINHA 1: Header Arquivo<br/>Registro tipo 0<br/>- Identifica o banco<br/>- Data do retorno] --> B[LINHA 2: Header Lote<br/>Registro tipo 1<br/>- Informações do lote processado]
    B --> C[LINHA 3: Segmento T - Boleto 1<br/>Registro tipo 3, T<br/>- Nosso número, código de ocorrência<br/>- Data de pagamento, valor pago<br/>- Motivo de rejeição se houver]
    C --> D[LINHA 4: Segmento T - Boleto 2<br/>... um segmento T para cada boleto]
    D --> E[LINHA N-1: Trailer Lote<br/>Registro tipo 5]
    E --> F[LINHA N: Trailer Arquivo<br/>Registro tipo 9]
    
    style A fill:#e1f5ff
    style B fill:#d1e5ff
    style C fill:#ffe1f5
    style D fill:#fff4e1
    style E fill:#f5e1ff
    style F fill:#ffe1e1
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
   - **Liquidado** (código 06 ou 17): `status='liquidado'`, `data_pagamento`, `valor_pago` (apenas retorno CNAB)
   - **Rejeitado**: Atualiza `observacoes` com motivo, `status='rejeitado'`
   - **Baixado** (código 09): `status='cancelado'` (baixado pelo banco)
   - **Nota**: Liquidação manual via interface usa `status='baixado'` para diferenciar de liquidação automática via retorno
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

```mermaid
flowchart TD
    A[1. GERAR REMESSA] --> B[Arquivo criado:<br/>remessas/2026/01/REM20260115_001.txt<br/>Registro: remessas_cnab id=1]
    B --> C[2. ENVIAR AO BANCO<br/>processo manual/externo]
    C --> D[3. BANCO PROCESSA<br/>processo interno do banco]
    D --> E[4. RECEBER RETORNO<br/>Arquivo: retornos/2026/01/retorno_20260115.txt<br/>Processamento automático]
    E --> F[5. ATUALIZAÇÃO AUTOMÁTICA<br/>Boletos atualizados:<br/>- Status alterado<br/>- Data de pagamento<br/>- Observações]
    F --> G[6. REGISTRO DO RETORNO<br/>Registro: retornos_cnab id=1<br/>Relacionamento: remessa_id = 1]
    
    style A fill:#4a90e2,color:#fff
    style B fill:#5ba0f2,color:#fff
    style C fill:#f5a623,color:#fff
    style D fill:#f5a623,color:#fff
    style E fill:#50c878,color:#fff
    style F fill:#7b68ee,color:#fff
    style G fill:#9b59b6,color:#fff
```

### Tabelas Relacionadas:

```mermaid
erDiagram
    REMESSAS_CNAB ||--o{ REMESSA_BOLETOS : "inclui"
    BOLETOS ||--o{ REMESSA_BOLETOS : "incluido_em"
    REMESSAS_CNAB ||--o| RETORNOS_CNAB : "tem_retorno_opcional"
    
    REMESSAS_CNAB {
        INTEGER id PK
        TEXT numero_remessa
        DATE data_geracao
    }
    
    BOLETOS {
        INTEGER id PK
        TEXT nosso_numero
        TEXT status
    }
    
    REMESSA_BOLETOS {
        INTEGER remessa_id FK
        INTEGER boleto_id FK
    }
    
    RETORNOS_CNAB {
        INTEGER id PK
        INTEGER remessa_id FK
        TEXT numero_retorno
    }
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
- ✅ Validações completas (boletos, empresa, CPF/CNPJ)
- ✅ Persistência no banco
- ✅ Endpoints funcionais
- ✅ Estrutura extensível
- ✅ Validador CPF/CNPJ integrado e em uso
- ✅ Validação de payload com Zod (`CreateRemessaSchema`)
- ✅ Preservação de ordem dos boletos na remessa

---

## 🎯 Próximos Passos (Opcional)

1. ✅ ~~Integrar validador de CPF/CNPJ nos DTOs~~ **CONCLUÍDO**
2. Adicionar upload de arquivo via multipart/form-data (atualmente aceita apenas `arquivo_path`)
3. Implementar múltiplos lotes por remessa (atualmente 1 lote por remessa)
4. Adicionar logs detalhados do processamento
5. Implementar outros bancos (seguindo mesmo padrão do Sicoob)
