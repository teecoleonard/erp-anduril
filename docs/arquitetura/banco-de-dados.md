# 📊 Documentação Completa do Banco de Dados SQLite

Este documento descreve detalhadamente todas as tabelas, campos, relacionamentos e índices do banco de dados SQLite utilizado no sistema ERP.

## 📋 Índice

1. [Diagramas da Estrutura do Banco](#diagramas-da-estrutura-do-banco)
2. [Tabela: `cadastro_contratual`](#1-tabela-cadastro_contratual)
3. [Tabela: `cadastro_simplificado`](#2-tabela-cadastro_simplificado)
4. [Tabela: `terrenos`](#3-tabela-terrenos)
5. [Tabela: `contratos`](#4-tabela-contratos)
6. [Tabela: `boletos`](#5-tabela-boletos)
7. [Tabela: `dados_empresa`](#6-tabela-dados_empresa)
8. [Tabela: `remessas_cnab`](#7-tabela-remessas_cnab)
9. [Tabela: `retornos_cnab`](#8-tabela-retornos_cnab)
10. [Tabela: `remessa_boletos`](#9-tabela-remessa_boletos)
11. [Índices](#índices-para-performance)
12. [Relacionamentos](#relacionamentos-entre-tabelas)

---

## 📊 Diagramas da Estrutura do Banco

### Diagrama ER (Entity Relationship)

Diagrama completo mostrando todas as tabelas, campos principais e relacionamentos:

```mermaid
erDiagram
    CADASTRO_CONTRATUAL ||--o| CADASTRO_SIMPLIFICADO : "tem"
    CADASTRO_CONTRATUAL ||--o{ CONTRATOS : "possui"
    CADASTRO_CONTRATUAL ||--o{ BOLETOS : "possui"
    CADASTRO_SIMPLIFICADO ||--o{ BOLETOS : "usado_em"
    TERRENOS ||--o{ CONTRATOS : "vendido_em"
    CONTRATOS ||--o{ BOLETOS : "possui"
    REMESSAS_CNAB ||--o| RETORNOS_CNAB : "tem_retorno"
    REMESSAS_CNAB ||--o{ REMESSA_BOLETOS : "inclui"
    BOLETOS ||--o{ REMESSA_BOLETOS : "incluido_em"

    CADASTRO_CONTRATUAL {
        INTEGER id PK
        TEXT nome_completo
        TEXT cpf_cnpj UK
        TEXT estado_civil
        TEXT email
        TEXT telefone
        TEXT endereco_completo
        TEXT cidade
        TEXT uf
        TEXT cep
        DATETIME created_at
        DATETIME updated_at
    }
    
    CADASTRO_SIMPLIFICADO {
        INTEGER id PK
        INTEGER cadastro_contratual_id FK
        TEXT nome_completo
        TEXT cpf_cnpj
        TEXT endereco
        TEXT email1
        TEXT email2
        TEXT telefone1
        DATETIME created_at
        DATETIME updated_at
    }

    TERRENOS {
        INTEGER id PK
        TEXT codigo UK
        TEXT descricao
        TEXT lote
        TEXT quadra
        REAL area
        TEXT logradouro
        REAL preco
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
        DATE data_minuta
        REAL saldo_financiado
        REAL valor_parcela
        TEXT corretor
        REAL taxa
        REAL valor_entrada
        INTEGER prazo
        INTEGER prazo_nominal
        DATE vencimento
        REAL primeira_parcela
        REAL saldo_devedor
        REAL valor_total
        INTEGER quantidade_parcelas
        TEXT status
        DATETIME created_at
        DATETIME updated_at
    }

    BOLETOS {
        INTEGER id PK
        INTEGER contrato_id FK
        INTEGER cliente_id FK
        INTEGER cadastro_simplificado_id FK
        TEXT numero_boleto UK
        TEXT nosso_numero
        INTEGER parcela
        REAL valor_parcela
        DATE data_vencimento
        DATE data_pagamento
        REAL valor_pago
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
        DATE data_geracao
        INTEGER quantidade_boletos
        REAL valor_total
        TEXT status
        TEXT arquivo_gerado
        TEXT observacoes
        DATETIME created_at
        DATETIME updated_at
    }

    RETORNOS_CNAB {
        INTEGER id PK
        INTEGER remessa_id FK
        TEXT numero_retorno UK
        DATE data_processamento
        INTEGER quantidade_registros
        INTEGER quantidade_aceitos
        INTEGER quantidade_rejeitados
        TEXT arquivo_processado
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
    A[CADASTRO_CONTRATUAL] -->|1:1| A1[CADASTRO_SIMPLIFICADO]
    A -->|1:N| B[CONTRATOS]
    C[TERRENOS] -->|1:N| B
    B -->|1:N| D[BOLETOS]
    A -->|1:N| D
    A1 -->|1:N| D
    D -->|N:M| E[REMESSA_BOLETOS]
    F[REMESSAS_CNAB] -->|N:M| E
    F -->|1:1 opcional| G[RETORNOS_CNAB]
    
    style A fill:#e1f5ff
    style A1 fill:#d1e5ff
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
    CADASTRO_CONTRATUAL[👤 CADASTRO_CONTRATUAL<br/>Dados cadastrais completos] --> CADASTRO_SIMPLIFICADO[📋 CADASTRO_SIMPLIFICADO<br/>Dados para boletos]
    CADASTRO_CONTRATUAL --> CONTRATOS[📄 CONTRATOS<br/>Acordo de compra e venda]
    TERRENOS[🏞️ TERRENOS<br/>Lotes disponíveis] --> CONTRATOS
    CONTRATOS --> BOLETOS[💳 BOLETOS<br/>Parcelas do contrato]
    CADASTRO_CONTRATUAL --> BOLETOS
    CADASTRO_SIMPLIFICADO --> BOLETOS
    BOLETOS --> REMESSA_BOLETOS[🔗 REMESSA_BOLETOS<br/>Tabela de relacionamento]
    REMESSAS_CNAB[📤 REMESSAS_CNAB<br/>Arquivos enviados ao banco] --> REMESSA_BOLETOS
    REMESSAS_CNAB --> RETORNOS_CNAB[📥 RETORNOS_CNAB<br/>Arquivos retornados pelo banco]
    
    style CADASTRO_CONTRATUAL fill:#4a90e2,color:#fff
    style CADASTRO_SIMPLIFICADO fill:#5ba0f2,color:#fff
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

## 1. Tabela: `cadastro_contratual`

Armazena informações cadastrais completas dos clientes do sistema, incluindo dados pessoais, endereço e informações do cônjuge/companheiro quando aplicável.

### Estrutura da Tabela

#### Dados Básicos

| Campo | Tipo | Restrições | Descrição |
|-------|------|------------|-----------|
| `id` | INTEGER | PRIMARY KEY, AUTOINCREMENT | Identificador único do cadastro |
| `nome_completo` | TEXT | NOT NULL | Nome completo do cliente (obrigatório) |
| `nacionalidade` | TEXT | DEFAULT 'BR' | Nacionalidade do cliente |
| `estado_civil` | TEXT | CHECK | Estado civil: 'casado', 'uniao_estavel', 'solteiro', 'viuvo', 'divorciado', 'separado_judicialmente' |
| `profissao` | TEXT | NULL | Profissão do cliente |
| `data_de_nascimento` | DATE | NULL | Data de nascimento (formato YYYY-MM-DD) |
| `naturalidade` | TEXT | NULL | Naturalidade do cliente |
| `nome_do_pai` | TEXT | NULL | Nome completo do pai |
| `nome_da_mae` | TEXT | NULL | Nome completo da mãe |
| `rg` | TEXT | NULL | Número do RG |
| `orgao_emissor` | TEXT | NULL | Órgão emissor do RG (ex: SSP/MG) |
| `cpf_cnpj` | TEXT | UNIQUE, NOT NULL | CPF ou CNPJ do cliente (único, obrigatório) |

#### Endereço

| Campo | Tipo | Restrições | Descrição |
|-------|------|------------|-----------|
| `endereco_completo` | TEXT | NULL | Endereço completo (rua, número, complemento) |
| `bairro` | TEXT | NULL | Bairro de residência |
| `cidade` | TEXT | NULL | Cidade de residência |
| `uf` | TEXT | NULL | Estado (UF) de residência |
| `cep` | TEXT | NULL | Código Postal (CEP) |
| `email` | TEXT | NULL | Endereço de e-mail do cliente |
| `telefone` | TEXT | NULL | Número de telefone do cliente |

#### Dados do Cônjuge/Companheiro (apenas para casado ou união estável)

| Campo | Tipo | Restrições | Descrição |
|-------|------|------------|-----------|
| `nome_do_conjuge` | TEXT | NULL | Nome completo do cônjuge/companheiro |
| `data_do_casamento` | DATE | NULL | Data do casamento |
| `regime_de_bens` | TEXT | NULL | Regime de bens do casamento |
| `livro_do_casamento` | TEXT | NULL | Livro do casamento |
| `folhas` | TEXT | NULL | Folhas do registro |
| `termo_matricula` | TEXT | NULL | Termo/matrícula do registro |
| `cartorio_do_casamento` | TEXT | NULL | Cartório do casamento |
| `regime_diferente_de_comunhao_parcial` | TEXT | CHECK | 'sim' ou 'nao' |
| `escritura_de_pacto_antenupcial` | TEXT | CHECK | 'sim' ou 'nao' |
| `dados_de_registro_do_pacto` | TEXT | NULL | Dados de registro do pacto antenupcial |
| `uniao_estavel` | TEXT | CHECK | 'sim' ou 'nao' |
| `dados_da_escritura_publica_de_uniao_estavel` | TEXT | NULL | Dados da escritura pública de união estável |
| `cpf_do_conjuge_companheiro` | TEXT | NULL | CPF do cônjuge/companheiro |
| `rg_do_conjuge_companheiro` | TEXT | NULL | RG do cônjuge/companheiro |
| `orgao_emissor_do_conjuge_companheiro` | TEXT | NULL | Órgão emissor do RG do cônjuge |
| `profissao_do_conjuge_companheiro` | TEXT | NULL | Profissão do cônjuge/companheiro |
| `data_de_nascimento_do_conjuge_companheiro` | DATE | NULL | Data de nascimento do cônjuge |
| `naturalidade_do_conjuge_companheiro` | TEXT | NULL | Naturalidade do cônjuge |
| `email_do_conjuge_companheiro` | TEXT | NULL | Email do cônjuge/companheiro |
| `telefone_do_conjuge_companheiro` | TEXT | NULL | Telefone do cônjuge/companheiro |

#### Timestamps

| Campo | Tipo | Restrições | Descrição |
|-------|------|------------|-----------|
| `created_at` | DATETIME | DEFAULT CURRENT_TIMESTAMP | Data e hora de criação do registro |
| `updated_at` | DATETIME | DEFAULT CURRENT_TIMESTAMP | Data e hora da última atualização |

### Relacionamentos

- Um cadastro contratual pode ter **um cadastro simplificado** (relação 1:1 com `cadastro_simplificado`)
- Um cadastro contratual pode ter **múltiplos contratos** (relação 1:N com `contratos`)
- Um cadastro contratual pode ter **múltiplos boletos** (relação 1:N com `boletos`)

### Observações

- Os campos do cônjuge/companheiro são obrigatórios apenas quando `estado_civil` for 'casado' ou 'uniao_estavel'
- O campo `cpf_cnpj` aceita tanto CPF quanto CNPJ, sendo validado pelo sistema
- O cadastro simplificado é criado automaticamente quando um cadastro contratual é criado

---

## 2. Tabela: `cadastro_simplificado`

Armazena informações simplificadas dos clientes, utilizadas especificamente para geração de boletos. Esta tabela é preenchida automaticamente a partir do `cadastro_contratual`, mas pode ser editada independentemente para personalizar os dados nos boletos.

### Estrutura da Tabela

| Campo | Tipo | Restrições | Descrição |
|-------|------|------------|-----------|
| `id` | INTEGER | PRIMARY KEY, AUTOINCREMENT | Identificador único do cadastro simplificado |
| `cadastro_contratual_id` | INTEGER | NOT NULL, FOREIGN KEY | Referência ao cadastro contratual (tabela `cadastro_contratual`) |
| `nome_completo` | TEXT | NOT NULL | Nome completo do cliente (obrigatório) |
| `cpf_cnpj` | TEXT | NOT NULL | CPF ou CNPJ do cliente |
| `endereco` | TEXT | NULL | Endereço completo |
| `bairro` | TEXT | NULL | Bairro |
| `cidade` | TEXT | NULL | Cidade |
| `uf` | TEXT | NULL | Estado (UF) |
| `cep` | TEXT | NULL | Código Postal (CEP) |
| `email1` | TEXT | NULL | Email principal (copiado do cadastro contratual) |
| `email2` | TEXT | NULL | Email secundário (opcional, pode ser adicionado manualmente) |
| `telefone1` | TEXT | NULL | Telefone principal (copiado do cadastro contratual) |
| `created_at` | DATETIME | DEFAULT CURRENT_TIMESTAMP | Data e hora de criação do registro |
| `updated_at` | DATETIME | DEFAULT CURRENT_TIMESTAMP | Data e hora da última atualização |

### Foreign Keys

- `cadastro_contratual_id` → `cadastro_contratual(id)` com `ON DELETE CASCADE` (deleta cadastro simplificado se cadastro contratual for deletado)

### Relacionamentos

- Um cadastro simplificado pertence a **um cadastro contratual** (N:1 com `cadastro_contratual`)
- Um cadastro simplificado pode ser usado em **múltiplos boletos** (relação 1:N com `boletos`)

### Observações

- O cadastro simplificado é criado automaticamente quando um cadastro contratual é criado
- Os campos `nome_completo`, `cpf_cnpj`, `endereco`, `bairro`, `cidade`, `uf`, `cep`, `email1` e `telefone1` são sincronizados automaticamente do cadastro contratual quando este é atualizado
- O campo `email2` é exclusivo do cadastro simplificado e pode ser adicionado manualmente para ter um segundo email nos boletos

---

## 3. Tabela: `terrenos`

Armazena informações dos lotes/terrenos disponíveis para venda.

### Estrutura da Tabela

| Campo | Tipo | Restrições | Descrição |
|-------|------|------------|-----------|
| `id` | INTEGER | PRIMARY KEY, AUTOINCREMENT | Identificador único do terreno |
| `codigo` | TEXT | UNIQUE, NOT NULL | Código identificador único do terreno (ex: "LOTE-001") |
| `descricao` | TEXT | NULL | Descrição detalhada do terreno (características, localização, etc.) |
| `lote` | TEXT | NULL | Número do lote |
| `quadra` | TEXT | NULL | Número da quadra |
| `area` | REAL | NULL | Área total do terreno em metros quadrados |
| `logradouro` | TEXT | NULL | Endereço/logradouro do terreno |
| `preco` | REAL | NOT NULL | Preço base/sugerido do terreno |
| `condicoes_pagamento` | TEXT | NULL | Condições de pagamento em texto livre |
| `status` | TEXT | DEFAULT 'disponivel', CHECK | Status do terreno: 'disponivel', 'reservado', 'vendido' |
| `created_at` | DATETIME | DEFAULT CURRENT_TIMESTAMP | Data e hora de criação do registro |
| `updated_at` | DATETIME | DEFAULT CURRENT_TIMESTAMP | Data e hora da última atualização |

### Observações Importantes

- **`preco`**: Preço base/sugerido do terreno. Os valores finais negociados (valor_total, valor_entrada, parcelas, taxa) são definidos no **contrato**, não no terreno.
- **Campos removidos**: Os campos `valor_bruto`, `valor_nominal`, `valor_entrada`, `quantidade_parcelas` e `correcao` foram removidos do terreno, pois pertencem ao contrato. Valores existentes foram migrados para `preco` durante a atualização.

### Valores Possíveis para `status`

- `'disponivel'`: Terreno disponível para venda
- `'reservado'`: Terreno reservado (aguardando confirmação)
- `'vendido'`: Terreno vendido (não está mais disponível)

### Relacionamentos

- Um terreno pode estar relacionado a **um ou mais contratos** (relação 1:N com `contratos`)

---

## 4. Tabela: `contratos`

Armazena os contratos de compra e venda entre clientes e terrenos. Esta tabela contém informações completas do contrato, incluindo dados do cliente (nome e CPF) para facilitar consultas e relatórios.

### Estrutura da Tabela

#### Dados Básicos

| Campo | Tipo | Restrições | Descrição |
|-------|------|------------|-----------|
| `id` | INTEGER | PRIMARY KEY, AUTOINCREMENT | Identificador único do contrato |
| `cliente_id` | INTEGER | NOT NULL, FOREIGN KEY | Referência ao cadastro contratual (tabela `cadastro_contratual`) |
| `terreno_id` | INTEGER | NOT NULL, FOREIGN KEY | Referência ao terreno (tabela `terrenos`) |
| `numero_contrato` | TEXT | UNIQUE, NOT NULL | Número único do contrato (formato: "ANO-TIMESTAMP-SEQUENCIAL") |
| `data_minuta` | DATE | NOT NULL | Data em que o contrato foi criado (preenchido automaticamente) |
| `status` | TEXT | DEFAULT 'ativo', CHECK | Status do contrato: 'ativo', 'inativo', 'cancelado', 'finalizado', 'inadimplente' |

#### Valores Financeiros

| Campo | Tipo | Restrições | Descrição |
|-------|------|------------|-----------|
| `valor_total` | REAL | NOT NULL | Valor total do contrato |
| `valor_entrada` | REAL | NULL | Valor da entrada paga/pactuada (não entra no saldo parcelado) |
| `saldo_financiado` | REAL | NOT NULL | Valor financiado sem juros (valor_total - valor_entrada) |
| `saldo_devedor` | REAL | NOT NULL | Saldo devedor atual (calculado dinamicamente) |
| `valor_parcela` | REAL | NOT NULL | Valor padrão de cada parcela (saldo_financiado / quantidade_parcelas) |
| `primeira_parcela` | REAL | NULL | Valor da primeira parcela (pode ser diferente de valor_parcela) |

#### Parcelas e Prazos

| Campo | Tipo | Restrições | Descrição |
|-------|------|------------|-----------|
| `quantidade_parcelas` | INTEGER | NOT NULL | Número total de parcelas do financiamento |
| `prazo` | INTEGER | NOT NULL | Prazo em meses (geralmente igual a quantidade_parcelas) |
| `prazo_nominal` | INTEGER | NOT NULL | Prazo nominal em meses (quanto falta para pagar) |
| `vencimento` | DATE | NULL | Data de vencimento do contrato |

#### Outros Campos

| Campo | Tipo | Restrições | Descrição |
|-------|------|------------|-----------|
| `corretor` | TEXT | NULL | Nome do corretor responsável pela venda |
| `taxa` | REAL | DEFAULT 0 | Taxa de juros, correção ou percentual (substitui o antigo campo `correcao`) |
| `created_at` | DATETIME | DEFAULT CURRENT_TIMESTAMP | Data e hora de criação do registro |
| `updated_at` | DATETIME | DEFAULT CURRENT_TIMESTAMP | Data e hora da última atualização |

### Foreign Keys

- `cliente_id` → `cadastro_contratual(id)` com `ON DELETE RESTRICT` (não permite deletar cadastro com contratos)
- `terreno_id` → `terrenos(id)` com `ON DELETE RESTRICT` (não permite deletar terreno com contratos)

### Valores Possíveis para `status`

- `'ativo'`: Contrato ativo (pagamentos em andamento)
- `'inativo'`: Contrato inativo (temporariamente suspenso)
- `'cancelado'`: Contrato cancelado
- `'finalizado'`: Contrato finalizado (todas as parcelas pagas)
- `'inadimplente'`: Contrato com pagamentos em atraso

### Cálculos Automáticos

- **`saldo_financiado`**: Calculado automaticamente como `valor_total - valor_entrada`
- **`saldo_devedor`**: Inicialmente igual a `saldo_financiado`, deve ser atualizado conforme boletos são pagos
- **`prazo_nominal`**: Inicialmente igual a `quantidade_parcelas`, deve ser atualizado conforme boletos são pagos
- **`data_minuta`**: Preenchida automaticamente com a data atual quando o contrato é criado
- **`cliente_nome`**: Não está armazenado na tabela. O nome completo do cliente (`nome_completo`) é sempre buscado via JOIN com `cadastro_contratual` quando necessário
- **`cpf_cnpj`**: Não está armazenado na tabela. O CPF/CNPJ do cliente é sempre buscado via JOIN com `cadastro_contratual.cpf_cnpj` quando necessário

### Relacionamentos

- Um contrato pertence a **um cadastro contratual** (N:1 com `cadastro_contratual`)
- Um contrato está relacionado a **um terreno** (N:1 com `terrenos`)
- Um contrato pode ter **múltiplos boletos** (relação 1:N com `boletos`)
- **IMPORTANTE**: Os boletos NÃO são gerados automaticamente quando um contrato é criado. Devem ser gerados manualmente através da interface de boletos ou do endpoint `POST /boletos/gerar-manualmente`

### Observações Importantes

- O campo `primeira_parcela` define o valor da primeira parcela, que pode ser diferente do `valor_parcela` padrão
- O campo `taxa` substitui o antigo campo `correcao` e será utilizado com uma tabela de reajuste no futuro
- O nome completo do cliente (`cliente_nome`) não é armazenado na tabela. Sempre é buscado via JOIN com `cadastro_contratual.nome_completo` quando necessário, garantindo que sempre esteja atualizado
- O CPF/CNPJ do cliente (`cpf_cnpj`) não é armazenado na tabela. Sempre é buscado via JOIN com `cadastro_contratual.cpf_cnpj` quando necessário, garantindo que sempre esteja atualizado
- O `saldo_devedor` e `prazo_nominal` devem ser recalculados periodicamente com base nos boletos pagos

---

## 5. Tabela: `boletos`

Armazena os boletos bancários gerados para pagamento das parcelas dos contratos.

### Estrutura da Tabela

| Campo | Tipo | Restrições | Descrição |
|-------|------|------------|-----------|
| `id` | INTEGER | PRIMARY KEY, AUTOINCREMENT | Identificador único do boleto |
| `contrato_id` | INTEGER | NOT NULL, FOREIGN KEY | Referência ao contrato (tabela `contratos`) |
| `cliente_id` | INTEGER | NOT NULL, FOREIGN KEY | Referência ao cadastro contratual (tabela `cadastro_contratual`) |
| `cadastro_simplificado_id` | INTEGER | NULL, FOREIGN KEY | Referência ao cadastro simplificado (tabela `cadastro_simplificado`) - usado para dados do boleto |
| `numero_boleto` | TEXT | UNIQUE, NOT NULL | Número único do boleto (gerado pelo sistema) |
| `nosso_numero` | TEXT | NULL | Número atribuído pelo banco (nosso número) - gerado quando CNAB é criado |
| `parcela` | INTEGER | NOT NULL | Número da parcela (1, 2, 3, ..., N) |
| `valor_parcela` | REAL | NOT NULL | Valor da parcela a ser paga |
| `data_vencimento` | DATE | NOT NULL | Data de vencimento do boleto |
| `data_pagamento` | DATE | NULL | Data em que o boleto foi pago (NULL se não pago) |
| `valor_pago` | REAL | NULL | Valor efetivamente pago (pode ser diferente de valor_parcela) |
| `status` | TEXT | DEFAULT 'aberto', CHECK | Status: 'aberto', 'liquidado', 'baixado', 'cancelado', 'vencido', 'rejeitado' |
| `codigo_barras` | TEXT | NULL | Código de barras do boleto |
| `linha_digitavel` | TEXT | NULL | Linha digitável do boleto |
| `observacoes` | TEXT | NULL | Observações e anotações sobre o boleto |
| `created_at` | DATETIME | DEFAULT CURRENT_TIMESTAMP | Data e hora de criação do registro |
| `updated_at` | DATETIME | DEFAULT CURRENT_TIMESTAMP | Data e hora da última atualização |

### Foreign Keys

- `contrato_id` → `contratos(id)` com `ON DELETE CASCADE` (deleta boletos se contrato for deletado)
- `cliente_id` → `cadastro_contratual(id)` com `ON DELETE RESTRICT` (não permite deletar cadastro com boletos)
- `cadastro_simplificado_id` → `cadastro_simplificado(id)` com `ON DELETE SET NULL` (mantém boleto mesmo se cadastro simplificado for deletado)

### Valores Possíveis para `status`

- `'aberto'`: Boleto gerado, aguardando pagamento
- `'liquidado'`: Boleto pago/liquidado via retorno CNAB
- `'baixado'`: Boleto pago/liquidado manualmente (não via CNAB)
- `'cancelado'`: Boleto cancelado
- `'vencido'`: Boleto vencido (não pago)
- `'rejeitado'`: Boleto rejeitado pelo banco no retorno CNAB

### Relacionamentos

- Um boleto pertence a **um contrato** (N:1 com `contratos`)
- Um boleto pertence a **um cadastro contratual** (N:1 com `cadastro_contratual`)
- Um boleto pode usar **um cadastro simplificado** (N:1 opcional com `cadastro_simplificado`) para dados específicos do boleto
- Um boleto pode estar incluído em **uma ou mais remessas CNAB** (relação N:M com `remessas_cnab` via `remessa_boletos`)

---

## 6. Tabela: `dados_empresa`

Armazena os dados da empresa necessários para geração de remessas CNAB 240. Esta tabela contém informações obrigatórias conforme especificação FEBRABAN e layout Sicoob.

### Estrutura da Tabela

```sql
CREATE TABLE dados_empresa (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tipo_inscricao TEXT NOT NULL CHECK(tipo_inscricao IN ('1', '2')), -- '1' = CPF, '2' = CNPJ
  numero_inscricao TEXT NOT NULL, -- CPF/CNPJ sem formatação
  codigo_transmissao TEXT, -- Código de transmissão do banco
  nome_empresa TEXT NOT NULL, -- Nome da empresa (máx 30 caracteres para CNAB)
  agencia TEXT, -- Agência
  digito_agencia TEXT, -- Dígito da agência
  conta_corrente TEXT, -- Conta corrente
  digito_conta TEXT, -- Dígito da conta
  carteira TEXT, -- Carteira
  codigo_cooperativa TEXT, -- Código da cooperativa (Sicoob)
  codigo_cliente TEXT, -- Código do cliente/beneficiário (Sicoob)
  modalidade TEXT, -- Modalidade (Sicoob)
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

### Campos Principais

| Campo | Tipo | Descrição | Obrigatório | Observações |
|-------|------|-----------|-------------|-------------|
| `id` | INTEGER | Identificador único | ✅ | Primary Key, Auto Increment |
| `tipo_inscricao` | TEXT | Tipo de inscrição | ✅ | '1' = CPF, '2' = CNPJ |
| `numero_inscricao` | TEXT | CPF/CNPJ sem formatação | ✅ | 11 dígitos (CPF) ou 14 dígitos (CNPJ) |
| `codigo_transmissao` | TEXT | Código de transmissão do banco | ❌ | 20 bytes conforme CNAB 240 |
| `nome_empresa` | TEXT | Nome da empresa | ✅ | Máximo 30 caracteres (limite CNAB 240) |
| `agencia` | TEXT | Agência bancária | ❌ | 5 bytes conforme CNAB 240 |
| `digito_agencia` | TEXT | Dígito verificador da agência | ❌ | 1 byte |
| `conta_corrente` | TEXT | Conta corrente | ❌ | 9-12 bytes conforme CNAB 240 |
| `digito_conta` | TEXT | Dígito verificador da conta | ❌ | 1 byte |
| `carteira` | TEXT | Carteira bancária | ❌ | Padrão: '01' |
| `codigo_cooperativa` | TEXT | Código da cooperativa (Sicoob) | ❌ | 4 dígitos - usado no cálculo do nosso número e código de barras |
| `codigo_cliente` | TEXT | Código do cliente/beneficiário (Sicoob) | ❌ | 10 dígitos - usado no cálculo do nosso número e código de barras |
| `modalidade` | TEXT | Modalidade (Sicoob) | ❌ | 2 dígitos - usado no código de barras |
| `created_at` | DATETIME | Data de criação | ✅ | Auto preenchido |
| `updated_at` | DATETIME | Data de atualização | ✅ | Auto atualizado |

### Observações Importantes

- **Único Registro**: O sistema mantém apenas um registro de dados da empresa (sempre o primeiro)
- **Validações**: 
  - CPF/CNPJ deve ser válido conforme validação implementada
  - Nome da empresa limitado a 30 caracteres (conforme especificação CNAB 240)
- **Uso em CNAB**: 
  - Os dados são utilizados no Header do Arquivo e Header de Lote das remessas CNAB 240
  - Os campos `codigo_cooperativa`, `codigo_cliente` e `modalidade` são usados para gerar o nosso número e código de barras
- **Fallback**: 
  - Se os dados da empresa não estiverem cadastrados, o sistema usa valores das variáveis de ambiente (.env) como fallback
  - Para os dados do Sicoob (`codigo_cooperativa`, `codigo_cliente`, `modalidade`): se não estiverem no banco, usa `SICOOB_COOPERATIVA`, `SICOOB_CODIGO_CLIENTE` e `SICOOB_MODALIDADE` do .env como fallback

### Endpoints Relacionados

- **GET** `/empresa` - Consultar dados da empresa
- **PUT** `/empresa` - Cadastrar/atualizar dados da empresa

---

## 7. Tabela: `remessas_cnab`

Armazena informações sobre as remessas CNAB geradas para envio aos bancos.

### Estrutura da Tabela

| Campo | Tipo | Restrições | Descrição |
|-------|------|------------|-----------|
| `id` | INTEGER | PRIMARY KEY, AUTOINCREMENT | Identificador único da remessa |
| `numero_remessa` | TEXT | UNIQUE, NOT NULL | Número único da remessa (gerado usando UUID v4, ex: "REM-550e8400-e29b-41d4-a716-446655440000") |
| `numero_remessa_original` | TEXT | UNIQUE, NULL | **[NOVO - FASE 1]** Cópia exata do `numero_remessa` gerado, usado para busca robusta em cascata ao vincular retorno |
| `codigo_empresa` | TEXT | NULL | **[NOVO - FASE 1]** CNPJ/CPF da empresa, usado como segunda estratégia de busca para vincular retorno |
| `agencia` | TEXT | NULL | **[NOVO - FASE 1]** Agência bancária, usado para identificar a remessa em caso de falta de número único |
| `conta_corrente` | TEXT | NULL | **[NOVO - FASE 1]** Conta corrente, usado para identificar a remessa em caso de falta de número único |
| `data_remessa` | DATE | NULL | **[NOVO - FASE 1]** Data em que a remessa foi gerada, usado como segunda estratégia de busca para vincular retorno |
| `data_geracao` | DATE | NOT NULL | Data em que a remessa foi gerada no sistema |
| `quantidade_boletos` | INTEGER | NOT NULL | Quantidade de boletos incluídos na remessa |
| `valor_total` | REAL | NOT NULL | Valor total dos boletos incluídos na remessa |
| `status` | TEXT | DEFAULT 'pendente', CHECK | Status: 'pendente', 'enviada', 'processada', 'erro' |
| `arquivo_gerado` | TEXT | NULL | Caminho completo do arquivo CNAB gerado |
| `observacoes` | TEXT | NULL | Observações sobre a remessa |
| `created_at` | DATETIME | DEFAULT CURRENT_TIMESTAMP | Data e hora de criação do registro |
| `updated_at` | DATETIME | DEFAULT CURRENT_TIMESTAMP | Data e hora da última atualização |

### Valores Possíveis para `status`

- `'pendente'`: Remessa gerada, aguardando envio
- `'enviada'`: Remessa enviada ao banco
- `'processada'`: Remessa processada pelo banco (retorno recebido)
- `'erro'`: Erro ao processar remessa

### Relacionamentos

- Uma remessa pode ter **um retorno CNAB** associado (relação 1:1 opcional com `retornos_cnab`)
- Uma remessa pode incluir **múltiplos boletos** (relação N:M com `boletos` via `remessa_boletos`)

---

## 8. Tabela: `retornos_cnab`

Armazena informações sobre os arquivos de retorno CNAB processados recebidos dos bancos.

### Estrutura da Tabela

| Campo | Tipo | Restrições | Descrição |
|-------|------|------------|-----------|
| `id` | INTEGER | PRIMARY KEY, AUTOINCREMENT | Identificador único do retorno |
| `remessa_id` | INTEGER | NULL, FOREIGN KEY | Referência à remessa original (tabela `remessas_cnab`) |
| `numero_retorno` | TEXT | UNIQUE, NOT NULL | Número único do retorno (ex: "RET-2024-001") |
| `data_processamento` | DATE | NOT NULL | Data em que o arquivo de retorno foi processado |
| `quantidade_registros` | INTEGER | NOT NULL | Total de registros processados no retorno |
| `quantidade_aceitos` | INTEGER | DEFAULT 0 | Total de boletos aceitos/liquidados (pagos) |
| `quantidade_rejeitados` | INTEGER | DEFAULT 0 | Total de boletos rejeitados pelo banco |
| `arquivo_processado` | TEXT | NULL | Caminho completo do arquivo de retorno processado |
| `observacoes` | TEXT | NULL | Observações sobre o processamento do retorno |
| `created_at` | DATETIME | DEFAULT CURRENT_TIMESTAMP | Data e hora de criação do registro |

### Foreign Keys

- `remessa_id` → `remessas_cnab(id)` com `ON DELETE SET NULL` (mantém retorno mesmo se remessa for deletada)

### Relacionamentos

- Um retorno pode estar relacionado a **uma remessa** (N:1 opcional com `remessas_cnab`)

---

## 9. Tabela: `remessa_boletos`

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

### Índices em `cadastro_contratual`
- `idx_cadastro_contratual_cpf_cnpj`: Índice no campo `cpf_cnpj` (busca rápida por CPF/CNPJ)
- `idx_cadastro_contratual_nome`: Índice no campo `nome_completo` (ordenação e busca por nome)
- `idx_cadastro_contratual_estado_civil`: Índice no campo `estado_civil` (filtros por estado civil)

### Índices em `cadastro_simplificado`
- `idx_cadastro_simplificado_cadastro_id`: Índice no campo `cadastro_contratual_id` (join com cadastro contratual)
- `idx_cadastro_simplificado_cpf_cnpj`: Índice no campo `cpf_cnpj` (busca rápida por CPF/CNPJ)

### Índices em `terrenos`
- `idx_terrenos_codigo`: Índice no campo `codigo` (busca rápida por código)
- `idx_terrenos_status`: Índice no campo `status` (filtros por status)

### Índices em `contratos`
- `idx_contratos_cliente`: Índice no campo `cliente_id` (join com cadastro_contratual)
- `idx_contratos_terreno`: Índice no campo `terreno_id` (join com terrenos)
- `idx_contratos_numero`: Índice no campo `numero_contrato` (busca por número)
- `idx_contratos_data`: Índice no campo `data_minuta` (filtros e ordenação por data)
- `idx_contratos_status`: Índice no campo `status` (filtros por status)

### Índices em `boletos`
- `idx_boletos_contrato`: Índice no campo `contrato_id` (join com contratos)
- `idx_boletos_cliente`: Índice no campo `cliente_id` (join com cadastro_contratual)
- `idx_boletos_cadastro_simplificado`: Índice no campo `cadastro_simplificado_id` (join com cadastro_simplificado)
- `idx_boletos_status`: Índice no campo `status` (filtros por status)
- `idx_boletos_vencimento`: Índice no campo `data_vencimento` (busca por vencimento)

### Índices em `remessas_cnab`
- `idx_remessas_numero`: Índice no campo `numero_remessa` (busca por número)
- `idx_remessas_data`: Índice no campo `data_geracao` (filtros e ordenação por data)

### Índices em `retornos_cnab`
- `idx_retornos_numero`: Índice no campo `numero_retorno` (busca por número)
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
        CADASTRO_CONTRATUAL[👤 CADASTRO_CONTRATUAL]
        CADASTRO_SIMPLIFICADO[📋 CADASTRO_SIMPLIFICADO]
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
    
    CADASTRO_CONTRATUAL -->|1:1<br/>ON DELETE CASCADE| CADASTRO_SIMPLIFICADO
    CADASTRO_CONTRATUAL -->|1:N<br/>ON DELETE RESTRICT| CONTRATOS
    TERRENOS -->|1:N<br/>ON DELETE RESTRICT| CONTRATOS
    CONTRATOS -->|1:N<br/>ON DELETE CASCADE| BOLETOS
    CADASTRO_CONTRATUAL -->|1:N<br/>ON DELETE RESTRICT| BOLETOS
    CADASTRO_SIMPLIFICADO -->|1:N<br/>ON DELETE SET NULL| BOLETOS
    REMESSAS_CNAB -->|N:M<br/>via REMESSA_BOLETOS| BOLETOS
    REMESSAS_CNAB -->|1:1 opcional<br/>ON DELETE SET NULL| RETORNOS_CNAB
    
    style CADASTRO_CONTRATUAL fill:#4a90e2,color:#fff,stroke:#2c5282
    style CADASTRO_SIMPLIFICADO fill:#5ba0f2,color:#fff,stroke:#3d6fa8
    style TERRENOS fill:#f5a623,color:#fff,stroke:#b87a14
    style CONTRATOS fill:#7b68ee,color:#fff,stroke:#5d4db8
    style BOLETOS fill:#50c878,color:#fff,stroke:#3a9d5f
    style REMESSAS_CNAB fill:#9b59b6,color:#fff,stroke:#7d3c98
    style RETORNOS_CNAB fill:#e74c3c,color:#fff,stroke:#c0392b
    style REMESSA_BOLETOS fill:#95a5a6,color:#fff,stroke:#7f8c8d
```

### Resumo dos Relacionamentos

1. **CADASTRO_CONTRATUAL → CADASTRO_SIMPLIFICADO** (1:1)
   - Um cadastro contratual tem um cadastro simplificado
   - Um cadastro simplificado pertence a um único cadastro contratual
   - `ON DELETE CASCADE`: Deleta cadastro simplificado se cadastro contratual for deletado

2. **CADASTRO_CONTRATUAL → CONTRATOS** (1:N)
   - Um cadastro contratual pode ter múltiplos contratos
   - Um contrato pertence a um único cadastro contratual
   - `ON DELETE RESTRICT`: Não permite deletar cadastro com contratos

3. **TERRENOS → CONTRATOS** (1:N)
   - Um terreno pode estar em múltiplos contratos
   - Um contrato refere-se a um único terreno
   - `ON DELETE RESTRICT`: Não permite deletar terreno com contratos

4. **CONTRATOS → BOLETOS** (1:N)
   - Um contrato pode ter múltiplos boletos (um por parcela)
   - Um boleto pertence a um único contrato
   - `ON DELETE CASCADE`: Deleta boletos se contrato for deletado
   - **IMPORTANTE**: Os boletos NÃO são gerados automaticamente quando um contrato é criado. Devem ser gerados manualmente através da interface de boletos

5. **CADASTRO_CONTRATUAL → BOLETOS** (1:N)
   - Um cadastro contratual pode ter múltiplos boletos
   - Um boleto pertence a um único cadastro contratual
   - `ON DELETE RESTRICT`: Não permite deletar cadastro com boletos

6. **CADASTRO_SIMPLIFICADO → BOLETOS** (1:N opcional)
   - Um cadastro simplificado pode ser usado em múltiplos boletos
   - Um boleto pode usar um cadastro simplificado (opcional)
   - `ON DELETE SET NULL`: Mantém boleto mesmo se cadastro simplificado for deletado

7. **REMESSAS_CNAB → RETORNOS_CNAB** (1:1 opcional)
   - Uma remessa pode ter um retorno associado
   - Um retorno pode estar relacionado a uma remessa
   - `ON DELETE SET NULL`: Mantém retorno mesmo se remessa for deletada

8. **REMESSAS_CNAB ↔ BOLETOS** (N:M via `remessa_boletos`)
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
- Não é possível deletar um cadastro contratual que possui contratos ou boletos ATIVOS
- Não é possível deletar um terreno que possui contratos
- Ao deletar um cadastro contratual, o cadastro simplificado associado será deletado automaticamente (CASCADE)
- Ao deletar um contrato, o terreno vinculado a ele retornará ao estado DISPONÍVEL
- Ao deletar uma remessa ou boleto, as relações em `remessa_boletos` serão removidas automaticamente

📝 **Manutenção:**
- Periodicamente execute `VACUUM` para otimizar o banco de dados
- Monitore o tamanho do arquivo `.sqlite` para detectar crescimento excessivo
- Faça backups regulares do arquivo `database.sqlite`

