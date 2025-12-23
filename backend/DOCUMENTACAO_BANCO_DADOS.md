# 📊 Documentação Completa do Banco de Dados SQLite

Este documento descreve detalhadamente todas as tabelas, campos, relacionamentos e índices do banco de dados SQLite utilizado no sistema ERP.

## 📋 Índice

1. [Diagramas da Estrutura do Banco](#diagramas-da-estrutura-do-banco)
2. [Tabela: `clientes`](#1-tabela-clientes)
3. [Tabela: `terrenos`](#2-tabela-terrenos)
4. [Tabela: `contratos`](#3-tabela-contratos)
5. [Tabela: `boletos`](#4-tabela-boletos)
6. [Tabela: `remessas_cnab`](#5-tabela-remessas_cnab)
7. [Tabela: `retornos_cnab`](#6-tabela-retornos_cnab)
8. [Tabela: `remessa_boletos`](#7-tabela-remessa_boletos)
9. [Índices](#índices-para-performance)
10. [Relacionamentos](#relacionamentos-entre-tabelas)

---

## 📊 Diagramas da Estrutura do Banco

### Diagrama ER (Entity Relationship)

Diagrama completo mostrando todas as tabelas, campos principais e relacionamentos:

```mermaid
erDiagram
    CLIENTES ||--o{ CONTRATOS : "possui"
    CLIENTES ||--o{ BOLETOS : "possui"
    TERRENOS ||--o{ CONTRATOS : "vendido_em"
    CONTRATOS ||--o{ BOLETOS : "gera"
    REMESSAS_CNAB ||--o| RETORNOS_CNAB : "tem_retorno"
    REMESSAS_CNAB ||--o{ REMESSA_BOLETOS : "inclui"
    BOLETOS ||--o{ REMESSA_BOLETOS : "incluido_em"

    CLIENTES {
        INTEGER id PK
        TEXT nome
        TEXT cpf UK
        TEXT email
        TEXT telefone
        TEXT endereco
        TEXT cidade
        TEXT estado
        TEXT cep
        DATETIME created_at
        DATETIME updated_at
    }

    TERRENOS {
        INTEGER id PK
        TEXT codigo UK
        TEXT descricao
        REAL metros
        REAL valor_bruto
        REAL valor_nominal
        REAL valor_entrada
        INTEGER quantidade_parcelas
        REAL correcao
        TEXT condicoes_pagamento
        TEXT status
        DATETIME created_at
        DATETIME updated_at
    }

    CONTRATOS {
        INTEGER id PK
        INTEGER cliente_id FK
        INTEGER terreno_id FK
        TEXT numero_contrato UK
        DATE data_assinatura
        REAL valor_total
        REAL valor_entrada
        INTEGER quantidade_parcelas
        REAL valor_parcela
        REAL correcao
        TEXT condicoes_pagamento
        TEXT status
        DATETIME created_at
        DATETIME updated_at
    }

    BOLETOS {
        INTEGER id PK
        INTEGER contrato_id FK
        INTEGER cliente_id FK
        TEXT numero_boleto UK
        TEXT nosso_numero
        INTEGER parcela
        REAL valor_parcela
        DATE data_vencimento
        DATE data_pagamento
        TEXT status
        TEXT codigo_barras
        TEXT linha_digitavel
        TEXT observacoes
        DATETIME created_at
        DATETIME updated_at
    }

    REMESSAS_CNAB {
        INTEGER id PK
        TEXT numero_remessa UK
        DATE data_remessa
        TEXT banco
        INTEGER quantidade_boletos
        TEXT arquivo_path
        TEXT status
        TEXT observacoes
        DATETIME created_at
    }

    RETORNOS_CNAB {
        INTEGER id PK
        INTEGER remessa_id FK
        TEXT numero_retorno UK
        DATE data_retorno
        TEXT banco
        TEXT arquivo_path
        INTEGER boletos_processados
        INTEGER boletos_liquidados
        INTEGER boletos_rejeitados
        TEXT observacoes
        DATETIME created_at
    }

    REMESSA_BOLETOS {
        INTEGER id PK
        INTEGER remessa_id FK
        INTEGER boleto_id FK
        DATETIME created_at
    }
```

### Diagrama de Fluxo de Relacionamentos

Fluxo visual mostrando como os dados fluem através das entidades:

```mermaid
flowchart TD
    A[CLIENTES] -->|1:N| B[CONTRATOS]
    C[TERRENOS] -->|1:N| B
    B -->|1:N| D[BOLETOS]
    A -->|1:N| D
    D -->|N:M| E[REMESSA_BOLETOS]
    F[REMESSAS_CNAB] -->|N:M| E
    F -->|1:1 opcional| G[RETORNOS_CNAB]
    
    style A fill:#e1f5ff
    style C fill:#fff4e1
    style B fill:#ffe1f5
    style D fill:#e1ffe1
    style F fill:#f5e1ff
    style G fill:#ffe1e1
    style E fill:#f0f0f0
```

### Diagrama de Hierarquia de Dados

Visualização hierárquica da estrutura de dados:

```mermaid
graph TD
    CLIENTES[👤 CLIENTES<br/>Dados cadastrais] --> CONTRATOS[📄 CONTRATOS<br/>Acordo de compra e venda]
    TERRENOS[🏞️ TERRENOS<br/>Lotes disponíveis] --> CONTRATOS
    CONTRATOS --> BOLETOS[💳 BOLETOS<br/>Parcelas do contrato]
    CLIENTES --> BOLETOS
    BOLETOS --> REMESSA_BOLETOS[🔗 REMESSA_BOLETOS<br/>Tabela de relacionamento]
    REMESSAS_CNAB[📤 REMESSAS_CNAB<br/>Arquivos enviados ao banco] --> REMESSA_BOLETOS
    REMESSAS_CNAB --> RETORNOS_CNAB[📥 RETORNOS_CNAB<br/>Arquivos retornados pelo banco]
    
    style CLIENTES fill:#4a90e2,color:#fff
    style TERRENOS fill:#f5a623,color:#fff
    style CONTRATOS fill:#7b68ee,color:#fff
    style BOLETOS fill:#50c878,color:#fff
    style REMESSAS_CNAB fill:#9b59b6,color:#fff
    style RETORNOS_CNAB fill:#e74c3c,color:#fff
    style REMESSA_BOLETOS fill:#95a5a6,color:#fff
```

### Legenda dos Relacionamentos

| Símbolo | Significado |
|---------|-------------|
| `1:N` | Um para muitos (One-to-Many) |
| `N:M` | Muitos para muitos (Many-to-Many) |
| `1:1` | Um para um (One-to-One) |
| `PK` | Primary Key (Chave Primária) |
| `FK` | Foreign Key (Chave Estrangeira) |
| `UK` | Unique Key (Chave Única) |

---

## 1. Tabela: `clientes`

Armazena informações cadastrais dos clientes do sistema.

### Estrutura da Tabela

| Campo | Tipo | Restrições | Descrição |
|-------|------|------------|-----------|
| `id` | INTEGER | PRIMARY KEY, AUTOINCREMENT | Identificador único do cliente |
| `nome` | TEXT | NOT NULL | Nome completo do cliente (obrigatório) |
| `cpf` | TEXT | UNIQUE, NOT NULL | CPF do cliente (único, obrigatório) |
| `email` | TEXT | NULL | Endereço de e-mail do cliente |
| `telefone` | TEXT | NULL | Número de telefone do cliente |
| `endereco` | TEXT | NULL | Endereço completo (rua, número, complemento) |
| `cidade` | TEXT | NULL | Cidade de residência |
| `estado` | TEXT | NULL | Estado (UF) de residência |
| `cep` | TEXT | NULL | Código Postal (CEP) |
| `created_at` | DATETIME | DEFAULT CURRENT_TIMESTAMP | Data e hora de criação do registro |
| `updated_at` | DATETIME | DEFAULT CURRENT_TIMESTAMP | Data e hora da última atualização |

### Relacionamentos

- Um cliente pode ter **múltiplos contratos** (relação 1:N com `contratos`)
- Um cliente pode ter **múltiplos boletos** (relação 1:N com `boletos`)

---

## 2. Tabela: `terrenos`

Armazena informações dos lotes/terrenos disponíveis para venda.

### Estrutura da Tabela

| Campo | Tipo | Restrições | Descrição |
|-------|------|------------|-----------|
| `id` | INTEGER | PRIMARY KEY, AUTOINCREMENT | Identificador único do terreno |
| `codigo` | TEXT | UNIQUE, NOT NULL | Código identificador único do terreno (ex: "LOTE-001") |
| `descricao` | TEXT | NULL | Descrição detalhada do terreno (características, localização, etc.) |
| `metros` | REAL | NOT NULL | Área total do terreno em metros quadrados (obrigatório) |
| `valor_bruto` | REAL | NOT NULL | Valor bruto do terreno antes de qualquer desconto/correção |
| `valor_nominal` | REAL | NOT NULL | Valor nominal de venda do terreno |
| `valor_entrada` | REAL | NULL | Valor sugerido para entrada (opcional) |
| `quantidade_parcelas` | INTEGER | NULL | Quantidade sugerida de parcelas (opcional) |
| `correcao` | REAL | DEFAULT 0 | Percentual ou valor de correção monetária aplicado |
| `condicoes_pagamento` | TEXT | NULL | Condições de pagamento em texto livre |
| `status` | TEXT | DEFAULT 'disponivel', CHECK | Status do terreno: 'disponivel', 'reservado', 'vendido' |
| `created_at` | DATETIME | DEFAULT CURRENT_TIMESTAMP | Data e hora de criação do registro |
| `updated_at` | DATETIME | DEFAULT CURRENT_TIMESTAMP | Data e hora da última atualização |

### Valores Possíveis para `status`

- `'disponivel'`: Terreno disponível para venda
- `'reservado'`: Terreno reservado (aguardando confirmação)
- `'vendido'`: Terreno vendido (não está mais disponível)

### Relacionamentos

- Um terreno pode estar relacionado a **um ou mais contratos** (relação 1:N com `contratos`)

---

## 3. Tabela: `contratos`

Armazena os contratos de compra e venda entre clientes e terrenos.

### Estrutura da Tabela

| Campo | Tipo | Restrições | Descrição |
|-------|------|------------|-----------|
| `id` | INTEGER | PRIMARY KEY, AUTOINCREMENT | Identificador único do contrato |
| `cliente_id` | INTEGER | NOT NULL, FOREIGN KEY | Referência ao cliente (tabela `clientes`) |
| `terreno_id` | INTEGER | NOT NULL, FOREIGN KEY | Referência ao terreno (tabela `terrenos`) |
| `numero_contrato` | TEXT | UNIQUE, NOT NULL | Número único do contrato (ex: "CT-2024-001") |
| `data_assinatura` | DATE | NOT NULL | Data de assinatura do contrato |
| `valor_total` | REAL | NOT NULL | Valor total do contrato |
| `valor_entrada` | REAL | NULL | Valor da entrada paga/pactuada |
| `quantidade_parcelas` | INTEGER | NOT NULL | Número total de parcelas do financiamento |
| `valor_parcela` | REAL | NOT NULL | Valor de cada parcela |
| `correcao` | REAL | DEFAULT 0 | Correção monetária aplicada (percentual ou valor fixo) |
| `condicoes_pagamento` | TEXT | NULL | Condições específicas de pagamento |
| `status` | TEXT | DEFAULT 'ativo', CHECK | Status do contrato: 'ativo', 'cancelado', 'finalizado' |
| `created_at` | DATETIME | DEFAULT CURRENT_TIMESTAMP | Data e hora de criação do registro |
| `updated_at` | DATETIME | DEFAULT CURRENT_TIMESTAMP | Data e hora da última atualização |

### Foreign Keys

- `cliente_id` → `clientes(id)` com `ON DELETE RESTRICT` (não permite deletar cliente com contratos)
- `terreno_id` → `terrenos(id)` com `ON DELETE RESTRICT` (não permite deletar terreno com contratos)

### Valores Possíveis para `status`

- `'ativo'`: Contrato ativo (pagamentos em andamento)
- `'cancelado'`: Contrato cancelado
- `'finalizado'`: Contrato finalizado (todas as parcelas pagas)

### Relacionamentos

- Um contrato pertence a **um cliente** (N:1 com `clientes`)
- Um contrato está relacionado a **um terreno** (N:1 com `terrenos`)
- Um contrato pode gerar **múltiplos boletos** (relação 1:N com `boletos`)

---

## 4. Tabela: `boletos`

Armazena os boletos bancários gerados para pagamento das parcelas dos contratos.

### Estrutura da Tabela

| Campo | Tipo | Restrições | Descrição |
|-------|------|------------|-----------|
| `id` | INTEGER | PRIMARY KEY, AUTOINCREMENT | Identificador único do boleto |
| `contrato_id` | INTEGER | NOT NULL, FOREIGN KEY | Referência ao contrato (tabela `contratos`) |
| `cliente_id` | INTEGER | NOT NULL, FOREIGN KEY | Referência ao cliente (tabela `clientes`) |
| `numero_boleto` | TEXT | UNIQUE, NOT NULL | Número único do boleto (gerado pelo sistema) |
| `nosso_numero` | TEXT | NOT NULL | Número atribuído pelo banco (nosso número) |
| `parcela` | INTEGER | NOT NULL | Número da parcela (1, 2, 3, ..., N) |
| `valor_parcela` | REAL | NOT NULL | Valor da parcela a ser paga |
| `data_vencimento` | DATE | NOT NULL | Data de vencimento do boleto |
| `data_pagamento` | DATE | NULL | Data em que o boleto foi pago (NULL se não pago) |
| `status` | TEXT | DEFAULT 'aberto', CHECK | Status: 'aberto', 'liquidado', 'cancelado', 'vencido' |
| `codigo_barras` | TEXT | NULL | Código de barras do boleto |
| `linha_digitavel` | TEXT | NULL | Linha digitável do boleto |
| `observacoes` | TEXT | NULL | Observações e anotações sobre o boleto |
| `created_at` | DATETIME | DEFAULT CURRENT_TIMESTAMP | Data e hora de criação do registro |
| `updated_at` | DATETIME | DEFAULT CURRENT_TIMESTAMP | Data e hora da última atualização |

### Foreign Keys

- `contrato_id` → `contratos(id)` com `ON DELETE CASCADE` (deleta boletos se contrato for deletado)
- `cliente_id` → `clientes(id)` com `ON DELETE RESTRICT` (não permite deletar cliente com boletos)

### Valores Possíveis para `status`

- `'aberto'`: Boleto gerado, aguardando pagamento
- `'liquidado'`: Boleto pago/liquidado
- `'cancelado'`: Boleto cancelado
- `'vencido'`: Boleto vencido (não pago)

### Relacionamentos

- Um boleto pertence a **um contrato** (N:1 com `contratos`)
- Um boleto pertence a **um cliente** (N:1 com `clientes`)
- Um boleto pode estar incluído em **uma ou mais remessas CNAB** (relação N:M com `remessas_cnab` via `remessa_boletos`)

---

## 5. Tabela: `remessas_cnab`

Armazena informações sobre as remessas CNAB geradas para envio aos bancos.

### Estrutura da Tabela

| Campo | Tipo | Restrições | Descrição |
|-------|------|------------|-----------|
| `id` | INTEGER | PRIMARY KEY, AUTOINCREMENT | Identificador único da remessa |
| `numero_remessa` | TEXT | UNIQUE, NOT NULL | Número único da remessa (ex: "REM-2024-001") |
| `data_remessa` | DATE | NOT NULL | Data em que a remessa foi gerada |
| `banco` | TEXT | NOT NULL | Nome ou código do banco destinatário |
| `quantidade_boletos` | INTEGER | DEFAULT 0 | Quantidade de boletos incluídos na remessa |
| `arquivo_path` | TEXT | NULL | Caminho completo do arquivo CNAB gerado |
| `status` | TEXT | DEFAULT 'gerada', CHECK | Status: 'gerada', 'enviada', 'processada' |
| `observacoes` | TEXT | NULL | Observações sobre a remessa |
| `created_at` | DATETIME | DEFAULT CURRENT_TIMESTAMP | Data e hora de criação do registro |

### Valores Possíveis para `status`

- `'gerada'`: Remessa gerada (arquivo criado)
- `'enviada'`: Remessa enviada ao banco
- `'processada'`: Remessa processada pelo banco (retorno recebido)

### Relacionamentos

- Uma remessa pode ter **um retorno CNAB** associado (relação 1:1 opcional com `retornos_cnab`)
- Uma remessa pode incluir **múltiplos boletos** (relação N:M com `boletos` via `remessa_boletos`)

---

## 6. Tabela: `retornos_cnab`

Armazena informações sobre os arquivos de retorno CNAB processados recebidos dos bancos.

### Estrutura da Tabela

| Campo | Tipo | Restrições | Descrição |
|-------|------|------------|-----------|
| `id` | INTEGER | PRIMARY KEY, AUTOINCREMENT | Identificador único do retorno |
| `remessa_id` | INTEGER | NULL, FOREIGN KEY | Referência à remessa original (tabela `remessas_cnab`) |
| `numero_retorno` | TEXT | UNIQUE, NOT NULL | Número único do retorno (ex: "RET-2024-001") |
| `data_retorno` | DATE | NOT NULL | Data do arquivo de retorno |
| `banco` | TEXT | NOT NULL | Nome ou código do banco remetente |
| `arquivo_path` | TEXT | NULL | Caminho completo do arquivo de retorno processado |
| `boletos_processados` | INTEGER | DEFAULT 0 | Total de boletos processados no retorno |
| `boletos_liquidados` | INTEGER | DEFAULT 0 | Total de boletos liquidados (pagos) |
| `boletos_rejeitados` | INTEGER | DEFAULT 0 | Total de boletos rejeitados pelo banco |
| `observacoes` | TEXT | NULL | Observações sobre o processamento do retorno |
| `created_at` | DATETIME | DEFAULT CURRENT_TIMESTAMP | Data e hora de criação do registro |

### Foreign Keys

- `remessa_id` → `remessas_cnab(id)` com `ON DELETE SET NULL` (mantém retorno mesmo se remessa for deletada)

### Relacionamentos

- Um retorno pode estar relacionado a **uma remessa** (N:1 opcional com `remessas_cnab`)

---

## 7. Tabela: `remessa_boletos`

Tabela intermediária (relacionamento N:M) que relaciona remessas CNAB com os boletos incluídos.

### Estrutura da Tabela

| Campo | Tipo | Restrições | Descrição |
|-------|------|------------|-----------|
| `id` | INTEGER | PRIMARY KEY, AUTOINCREMENT | Identificador único do registro |
| `remessa_id` | INTEGER | NOT NULL, FOREIGN KEY | Referência à remessa (tabela `remessas_cnab`) |
| `boleto_id` | INTEGER | NOT NULL, FOREIGN KEY | Referência ao boleto (tabela `boletos`) |
| `created_at` | DATETIME | DEFAULT CURRENT_TIMESTAMP | Data e hora de criação do registro |

### Foreign Keys

- `remessa_id` → `remessas_cnab(id)` com `ON DELETE CASCADE` (deleta relações se remessa for deletada)
- `boleto_id` → `boletos(id)` com `ON DELETE CASCADE` (deleta relações se boleto for deletado)

### Constraint UNIQUE

- `UNIQUE(remessa_id, boleto_id)`: Garante que um boleto não pode estar duplicado na mesma remessa

### Relacionamentos

- Esta tabela estabelece a relação **N:M** entre `remessas_cnab` e `boletos`

---

## Índices para Performance

O sistema cria índices automáticos para otimizar consultas frequentes:

### Índices em `clientes`
- `idx_clientes_cpf`: Índice no campo `cpf` (busca rápida por CPF)
- `idx_clientes_nome`: Índice no campo `nome` (ordenação e busca por nome)

### Índices em `terrenos`
- `idx_terrenos_codigo`: Índice no campo `codigo` (busca rápida por código)
- `idx_terrenos_status`: Índice no campo `status` (filtros por status)

### Índices em `contratos`
- `idx_contratos_cliente`: Índice no campo `cliente_id` (join com clientes)
- `idx_contratos_terreno`: Índice no campo `terreno_id` (join com terrenos)
- `idx_contratos_numero`: Índice no campo `numero_contrato` (busca por número)
- `idx_contratos_data`: Índice no campo `data_assinatura` (filtros e ordenação por data)
- `idx_contratos_status`: Índice no campo `status` (filtros por status)

### Índices em `boletos`
- `idx_boletos_contrato`: Índice no campo `contrato_id` (join com contratos)
- `idx_boletos_cliente`: Índice no campo `cliente_id` (join com clientes)
- `idx_boletos_status`: Índice no campo `status` (filtros por status)
- `idx_boletos_vencimento`: Índice no campo `data_vencimento` (busca por vencimento)
- `idx_boletos_numero`: Índice no campo `numero_boleto` (busca por número)

### Índices em `remessas_cnab`
- `idx_remessas_data`: Índice no campo `data_remessa` (filtros e ordenação por data)
- `idx_remessas_status`: Índice no campo `status` (filtros por status)

### Índices em `retornos_cnab`
- `idx_retornos_remessa`: Índice no campo `remessa_id` (join com remessas)

### Índices em `remessa_boletos`
- `idx_remessa_boletos_remessa`: Índice no campo `remessa_id` (join com remessas)
- `idx_remessa_boletos_boleto`: Índice no campo `boleto_id` (join com boletos)

---

## Relacionamentos Entre Tabelas

### Diagrama de Relacionamentos

```mermaid
graph LR
    subgraph "Entidades Principais"
        CLIENTES[👤 CLIENTES]
        TERRENOS[🏞️ TERRENOS]
        CONTRATOS[📄 CONTRATOS]
    end
    
    subgraph "Gestão de Pagamentos"
        BOLETOS[💳 BOLETOS]
    end
    
    subgraph "Processamento CNAB"
        REMESSAS_CNAB[📤 REMESSAS_CNAB]
        RETORNOS_CNAB[📥 RETORNOS_CNAB]
        REMESSA_BOLETOS[🔗 REMESSA_BOLETOS]
    end
    
    CLIENTES -->|1:N<br/>ON DELETE RESTRICT| CONTRATOS
    TERRENOS -->|1:N<br/>ON DELETE RESTRICT| CONTRATOS
    CONTRATOS -->|1:N<br/>ON DELETE CASCADE| BOLETOS
    CLIENTES -->|1:N<br/>ON DELETE RESTRICT| BOLETOS
    REMESSAS_CNAB -->|N:M<br/>via REMESSA_BOLETOS| BOLETOS
    REMESSAS_CNAB -->|1:1 opcional<br/>ON DELETE SET NULL| RETORNOS_CNAB
    
    style CLIENTES fill:#4a90e2,color:#fff,stroke:#2c5282
    style TERRENOS fill:#f5a623,color:#fff,stroke:#b87a14
    style CONTRATOS fill:#7b68ee,color:#fff,stroke:#5d4db8
    style BOLETOS fill:#50c878,color:#fff,stroke:#3a9d5f
    style REMESSAS_CNAB fill:#9b59b6,color:#fff,stroke:#7d3c98
    style RETORNOS_CNAB fill:#e74c3c,color:#fff,stroke:#c0392b
    style REMESSA_BOLETOS fill:#95a5a6,color:#fff,stroke:#7f8c8d
```

### Resumo dos Relacionamentos

1. **CLIENTES → CONTRATOS** (1:N)
   - Um cliente pode ter múltiplos contratos
   - Um contrato pertence a um único cliente
   - `ON DELETE RESTRICT`: Não permite deletar cliente com contratos

2. **TERRENOS → CONTRATOS** (1:N)
   - Um terreno pode estar em múltiplos contratos
   - Um contrato refere-se a um único terreno
   - `ON DELETE RESTRICT`: Não permite deletar terreno com contratos

3. **CONTRATOS → BOLETOS** (1:N)
   - Um contrato gera múltiplos boletos (um por parcela)
   - Um boleto pertence a um único contrato
   - `ON DELETE CASCADE`: Deleta boletos se contrato for deletado

4. **CLIENTES → BOLETOS** (1:N)
   - Um cliente pode ter múltiplos boletos
   - Um boleto pertence a um único cliente
   - `ON DELETE RESTRICT`: Não permite deletar cliente com boletos

5. **REMESSAS_CNAB → RETORNOS_CNAB** (1:1 opcional)
   - Uma remessa pode ter um retorno associado
   - Um retorno pode estar relacionado a uma remessa
   - `ON DELETE SET NULL`: Mantém retorno mesmo se remessa for deletada

6. **REMESSAS_CNAB ↔ BOLETOS** (N:M via `remessa_boletos`)
   - Uma remessa pode incluir múltiplos boletos
   - Um boleto pode estar em múltiplas remessas (caso seja reenviado)
   - `ON DELETE CASCADE`: Deleta relações se remessa ou boleto for deletado

---

## Tipos de Dados Utilizados

- **INTEGER**: Números inteiros (IDs, quantidades, parcelas)
- **REAL**: Números decimais (valores monetários, áreas, percentuais)
- **TEXT**: Strings de texto (nomes, descrições, códigos, CPFs)
- **DATE**: Data no formato YYYY-MM-DD
- **DATETIME**: Data e hora no formato ISO 8601

---

## Convenções e Boas Práticas

1. **Timestamps**: Todas as tabelas principais possuem `created_at` e `updated_at` para auditoria
2. **Soft Deletes**: Embora não implementado, a estrutura permite adicionar campo `deleted_at` futuramente
3. **Nomes Únicos**: Campos críticos como CPF, código de terreno, número de contrato e boleto são únicos
4. **Validações**: CHECK constraints garantem valores válidos para campos de status
5. **Integridade Referencial**: Foreign keys garantem consistência dos dados
6. **Cascatas Inteligentes**: 
   - CASCADE para remoções lógicas (boletos com contrato)
   - RESTRICT para proteção de dados importantes (clientes, terrenos)

---

## Observações Importantes

⚠️ **Atenção ao Deletar Dados:**
- Não é possível deletar um cliente que possui contratos ou boletos
- Não é possível deletar um terreno que possui contratos
- Ao deletar um contrato, todos os seus boletos serão deletados automaticamente
- Ao deletar uma remessa ou boleto, as relações em `remessa_boletos` serão removidas automaticamente

📝 **Manutenção:**
- Periodicamente execute `VACUUM` para otimizar o banco de dados
- Monitore o tamanho do arquivo `.sqlite` para detectar crescimento excessivo
- Faça backups regulares do arquivo `database.sqlite`

