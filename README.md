# ERP Anduril

Sistema desktop local para gestão completa de clientes, contratos, terrenos e boletos bancários com integração CNAB 240.

## 📋 Índice

1. [Visão Geral](#visão-geral)
2. [Características Principais](#características-principais)
3. [Arquitetura](#arquitetura)
4. [Tecnologias](#tecnologias)
5. [Estrutura do Projeto](#estrutura-do-projeto)
6. [Funcionalidades](#funcionalidades)
7. [Documentação](#documentação)

---

## 🎯 Visão Geral

O **ERP Anduril** é uma aplicação desktop desenvolvida com Electron que oferece gestão completa de:

- **Cadastro de Clientes e Contratos**: Gerenciamento completo de informações de clientes e seus contratos
- **Estoque de Terrenos**: Controle de disponibilidade, valores e condições de pagamento
- **Gestão de Boletos**: Criação manual de boletos (por contrato, múltiplos contratos, mês/ano ou intervalo de datas), acompanhamento, controle de status e liquidação manual
- **Integração CNAB 240**: Geração de remessas bancárias (Sicoob) e processamento de retornos para atualização automática de status
- **Dados da Empresa**: Cadastro e gerenciamento dos dados da empresa (CNPJ, nome, dados bancários) necessários para geração de remessas CNAB 240
- **Gerenciamento de Banco de Dados**: Visualização de informações, acesso a backups e alteração de localização do banco
- **Exportação**: Geração de relatórios em Excel para análise e compartilhamento

### Características Principais

- ✅ **100% Offline**: Funciona sem necessidade de conexão com internet
- ✅ **Instalação Local**: Aplicativo desktop instalado no computador do usuário
- ✅ **Persistência Robusta**: Banco de dados SQLite para garantia de consistência
- ✅ **Backup Automático**: Sistema de backup automático após cada alteração crítica no banco de dados
- ✅ **Gerenciamento de Banco**: Interface completa para visualizar informações, acessar backups e alterar localização do banco
- ✅ **Exportação Flexível**: Geração de relatórios em Excel para análise e compartilhamento
- ✅ **Integração Bancária**: Suporte completo ao padrão CNAB 240 (Sicoob)

---

## 🏗️ Arquitetura

### Visão Geral da Arquitetura

```mermaid
sequenceDiagram
    participant User as User (Desktop)
    participant Frontend as Frontend<br/>(React + TS)
    participant Backend as Backend<br/>(NestJS)
    participant DB as SQLite<br/>(database.sqlite)

    User->>Frontend: Interage com Interface<br/>(Formulários, Botões)
    activate Frontend
    Frontend->>Frontend: Validações UI
    
    Frontend->>Backend: HTTP Request<br/>(POST/GET/PATCH/DELETE)
    activate Backend
    Backend->>Backend: Validações<br/>Regras de Negócio
    
    Backend->>DB: Query SQL<br/>(SELECT/INSERT/UPDATE/DELETE)
    activate DB
    DB-->>Backend: Resultado<br/>(Dados ou Confirmação)
    deactivate DB
    
    alt Operação CNAB
        Backend->>Backend: Gerar Remessa CNAB 240<br/>Processar Retorno
    else Operação Excel
        Backend->>Backend: Gerar Arquivo Excel<br/>Formatar Dados
    end
    
    Backend-->>Frontend: HTTP Response<br/>(JSON)
    deactivate Backend
    
    Frontend->>Frontend: Atualizar UI<br/>Mostrar Feedback
    Frontend-->>User: Exibir Resultado<br/>Toast/Success Message
    deactivate Frontend
```

### Separação de Responsabilidades

#### 🖥️ Electron (Camada de Aplicação)
- **Responsabilidade**: Empacotar aplicação, gerenciar janelas, iniciar backend e frontend
- **Não faz**: Regras de negócio, acesso direto ao banco

#### 🎨 React + TypeScript (Frontend)
- **Responsabilidade**: Interface do usuário, validações visuais, experiência do usuário
- **Não faz**: Acesso direto ao banco, geração de Excel, lógica de CNAB
- **Comunicação**: Apenas via API HTTP com backend local

#### ⚙️ NestJS (Backend Local)
- **Responsabilidade**: 
  - Regras de negócio
  - Validações de dados (Zod)
  - Geração e processamento de CNAB 240
  - Exportação para Excel
  - Acesso ao banco de dados
  - Logging e tratamento de erros
  - Sistema de backup automático
- **Comunicação**: API REST em `localhost:3000` (invisível ao usuário)

#### 🗄️ SQLite (Persistência)
- **Responsabilidade**: Armazenamento principal de dados
- **Características**: 
  - Arquivo único (`database.sqlite`)
  - Transações ACID
  - Zero configuração
  - **Backup automático**: Sistema de backup automático após cada alteração crítica
  - **Gerenciamento via interface**: Visualização de informações, acesso a backups e alteração de localização

---

## 🛠️ Tecnologias

### Stack Principal

| Tecnologia | Versão | Propósito | Justificativa |
|------------|--------|-----------|---------------|
| **Electron** | ^28.x | Aplicação desktop | Empacota tudo em .exe, gerencia janelas |
| **React** | ^18.x | Interface do usuário | Componentização, reatividade |
| **TypeScript** | ^5.x | Tipagem estática | Segurança de tipos, melhor DX |
| **NestJS** | ^10.x | Backend local | Arquitetura modular, robustez |
| **SQLite** | better-sqlite3 | Banco de dados | ACID, zero config, arquivo único |
| **xlsx** | ^0.18.x | Exportação Excel | Geração de planilhas |

### Bibliotecas de Apoio

- **React Query (TanStack Query)**: Gerenciamento de estado do servidor, cache
- **React Hook Form**: Formulários performáticos
- **Zod**: Validação de schemas (TypeScript-first) - usado no backend e frontend
- **Winston**: Logging estruturado
- **date-fns**: Manipulação de datas
- **class-validator**: Validações no backend
- **@nestjs/schedule**: Agendamento de tarefas (backup diário automático)

---

## 📁 Estrutura do Projeto

```
erp/
├── backend/              # Backend NestJS
│   ├── src/
│   │   ├── app.module.ts
│   │   ├── main.ts
│   │   ├── backup/       # Sistema de backup
│   │   ├── boletos/      # Gestão de boletos
│   │   ├── cnab/         # CNAB 240 (remessa e retorno)
│   │   ├── clientes/     # Cadastro contratual
│   │   ├── contratos/    # Gestão de contratos
│   │   ├── database/     # Serviço de banco de dados
│   │   ├── empresa/      # Dados da empresa
│   │   ├── exportacao/   # Exportação Excel
│   │   ├── terrenos/     # Gestão de terrenos
│   │   └── common/       # Utilitários compartilhados
│   ├── database.sqlite   # Banco de dados (gerado automaticamente)
│   └── backups/          # Backups automáticos
│
├── frontend/             # Frontend React
│   ├── src/
│   │   ├── pages/       # Páginas principais
│   │   │   ├── Dashboard/
│   │   │   ├── Clientes/
│   │   │   ├── Contratos/
│   │   │   ├── Terrenos/
│   │   │   ├── Boletos/
│   │   │   ├── CNAB/
│   │   │   ├── Empresa/
│   │   │   ├── BancoDados/
│   │   │   └── Admin/
│   │   ├── components/   # Componentes reutilizáveis
│   │   ├── services/     # Serviços de API
│   │   ├── hooks/        # Custom hooks
│   │   └── utils/        # Utilitários
│   └── dist/             # Build de produção
│
├── electron/             # Aplicação Electron
│   ├── main.ts           # Processo principal
│   ├── preload.ts        # Script de preload
│   └── dist/             # Build de produção
│
└── scripts/              # Scripts auxiliares
```

---

## ✨ Funcionalidades

### 1. Gestão de Clientes
- Cadastro completo de clientes (dados pessoais, endereço, contato)
- Busca e filtros
- Edição e exclusão

### 2. Gestão de Terrenos
- Cadastro de terrenos com código, descrição, área, valor
- Controle de status (disponível, vendido, reservado)
- Filtros e busca

### 3. Gestão de Contratos
- Criação de contratos vinculados a clientes e terrenos
- Cálculo automático de parcelas
- Acompanhamento de status

### 4. Gestão de Boletos
- **Geração manual de boletos**:
  - Por contrato específico
  - Múltiplos contratos
  - Por mês/ano
  - Por intervalo de datas
- Controle de status (aberto, liquidado, cancelado, vencido)
- **Liquidação manual** com data de pagamento e observações
- Filtros avançados

### 5. CNAB 240 (Sicoob)
- **Geração de Remessas**: Criação de arquivos CNAB 240 para envio ao banco
- **Processamento de Retornos**: Importação de arquivos de retorno para atualização automática de status dos boletos
- Backup automático antes de operações críticas

### 6. Dados da Empresa
- Cadastro de CNPJ, nome, dados bancários
- Necessário para geração de remessas CNAB

### 7. Gerenciamento de Banco de Dados
- Visualização de informações do banco (tamanho, última modificação)
- Listagem de backups disponíveis
- Criação de backup manual
- Restauração de backups
- Alteração de localização do banco

### 8. Exportação
- Exportação de relatórios em Excel
- Relatório completo com todas as informações

### 9. Dashboard
- Visão geral com estatísticas
- Contadores de clientes, terrenos, contratos, boletos

---

## 📚 Documentação

Toda a documentação fica em [`docs/`](docs/README.md). Pontos de entrada:

- **[Índice da documentação](docs/README.md)** — mapa de tudo o que existe
- **[Princípios de arquitetura](docs/arquitetura/principios.md)** e **[banco de dados](docs/arquitetura/banco-de-dados.md)**
- **[Referência rápida](docs/referencia-rapida.md)** — endpoints, queries e checklist
- **[CNAB](docs/cnab/guias/README.md)** — guias de remessa/retorno e [especificações Sicoob](docs/cnab/especificacoes/sicoob-cnab240.md)
- **[Reajustes de contratos](docs/contratos/reajustes/README.md)**
- **[Desenvolvimento](docs/desenvolvimento/configuracao-env.md)** — `.env`, [build do Electron](docs/desenvolvimento/electron/build.md) e [debug](docs/desenvolvimento/electron/debug.md)
- **[Histórico](docs/historico/README.md)** — análises e relatórios antigos, apenas para consulta

---

## 🔒 Segurança e Qualidade

### Segurança Implementada

- ✅ **Validação de Paths IPC**: Prevenção de path traversal e nomes reservados do Windows
- ✅ **Validação de Payloads**: Schemas Zod para validação de dados de entrada
- ✅ **Async IO**: Operações de arquivo não-bloqueantes para melhor UX
- ✅ **Backup Automático**: Backup antes de operações críticas (CNAB, retorno)

### Qualidade de Código

- ✅ **TypeScript**: Tipagem estática em todo o projeto
- ✅ **Validação em Múltiplas Camadas**: Frontend (Zod), Backend (Zod + class-validator)
- ✅ **Logging Estruturado**: Winston para logs detalhados
- ✅ **Tratamento de Erros**: Filtros globais de exceção
- ✅ **Preservação de Ordem**: Ordem de boletos preservada em remessas CNAB
- ✅ **UX Consistente**: Notificações não-bloqueantes em toda aplicação

---

## 📊 Status do Projeto

### ✅ Funcionalidades Implementadas

- [x] CRUD completo de clientes, contratos, terrenos
- [x] Geração manual de boletos (múltiplas opções)
- [x] Liquidação manual de boletos
- [x] Geração de remessas CNAB 240 (Sicoob)
- [x] Processamento de retornos CNAB 240
- [x] Cadastro de dados da empresa
- [x] Sistema de backup automático
- [x] Gerenciamento de banco de dados
- [x] Exportação para Excel
- [x] Dashboard com estatísticas

### 🔄 Melhorias Recentes (Fevereiro 2026)

- ✅ Campo "Custo" em Terrenos e Contratos
- ✅ Ajuste manual de data de vencimento para contratos especiais
- ✅ Otimização de comunicação IPC para links externos
- ✅ Correção de tipos booleanos em Cliente
- ✅ Melhorias de estilos e interface

---

## 📝 Licença

Todos os direitos reservados

---

## 👤 Autor

Leonardo

---

**Versão do Documento**: 2.0  
**Última Atualização**: Fevereiro 7, 2026  
**Status**: ✅ Projeto Ativo e em Desenvolvimento
