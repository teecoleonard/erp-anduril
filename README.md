# ERP Anduril

Aplicação desktop para gestão de loteamentos: clientes, terrenos, contratos, boletos e integração bancária CNAB 240 (Sicoob). Funciona 100% offline, com banco de dados local.

![Electron](https://img.shields.io/badge/Electron-28-47848F?logo=electron&logoColor=white)
![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)
![NestJS](https://img.shields.io/badge/NestJS-10-E0234E?logo=nestjs&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-better--sqlite3-003B57?logo=sqlite&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)

## Sumário

- [Funcionalidades](#funcionalidades)
- [Arquitetura](#arquitetura)
- [Stack](#stack)
- [Primeiros passos](#primeiros-passos)
- [Testes e qualidade](#testes-e-qualidade)
- [Build e distribuição](#build-e-distribuição)
- [Docker](#docker)
- [Estrutura do repositório](#estrutura-do-repositório)
- [Documentação](#documentação)
- [Licença](#licença)

## Funcionalidades

| Módulo | O que faz |
| --- | --- |
| **Clientes** | Cadastro completo (dados pessoais, endereço, contato), busca e filtros |
| **Terrenos** | Estoque com código, área, valor e custo; status disponível / reservado / vendido |
| **Contratos** | Vinculação cliente ↔ terreno, cálculo de parcelas, contratos especiais com vencimento ajustável |
| **Reajustes** | Reajuste das parcelas futuras com saldo devedor sempre sincronizado com os boletos |
| **Boletos** | Geração por contrato, em lote, por mês/ano ou por intervalo de datas; liquidação manual |
| **CNAB 240 (Sicoob)** | Geração de remessas e importação de retornos com atualização automática dos boletos |
| **Empresa** | CNPJ, razão social e dados bancários usados nas remessas |
| **Banco de dados** | Backup automático e manual, restauração e troca do local do arquivo |
| **Exportação** | Relatórios em Excel |
| **Dashboard** | Indicadores gerais de clientes, terrenos, contratos e boletos |

## Arquitetura

```mermaid
flowchart LR
    U([Usuário]) --> E[Electron<br/>janela e ciclo de vida]
    E --> F[Frontend<br/>React + Vite]
    F -- HTTP / JSON<br/>localhost:3000 --> B[Backend<br/>NestJS]
    B --> D[(SQLite<br/>database.sqlite)]
    B --> X[[Arquivos CNAB<br/>e Excel]]
```

Cada camada tem uma responsabilidade:

- **Electron** empacota a aplicação, inicia o backend local e gerencia janelas. Não contém regra de negócio.
- **Frontend** cuida da interface e das validações visuais. Fala com o backend apenas por HTTP.
- **Backend** concentra regras de negócio, validação (Zod + class-validator), geração e leitura de CNAB, exportação, logging (Winston) e backups agendados.
- **SQLite** guarda os dados em um arquivo único, com transações ACID e backup automático antes de operações críticas.

Detalhes em [Princípios de arquitetura](docs/arquitetura/principios.md) e [Banco de dados](docs/arquitetura/banco-de-dados.md).

## Stack

| Camada | Tecnologias |
| --- | --- |
| Desktop | Electron 28, electron-builder |
| Frontend | React 18, Vite 5, React Router, TanStack Query, React Hook Form, Zod, Axios |
| Backend | NestJS 10, better-sqlite3, Zod, class-validator, Winston, @nestjs/schedule, xlsx |
| Testes | Jest (backend), Playwright (E2E) |
| Infra opcional | Docker Compose, Makefile |

## Primeiros passos

### Pré-requisitos

- Node.js 18 ou superior e npm 9 ou superior
- Ferramentas de compilação nativa para o `better-sqlite3` (no Windows, Visual Studio Build Tools)

### Instalação

```bash
git clone https://github.com/teecoleonard/erp-anduril.git
cd erp-anduril
npm run install:all
cp backend/.env.example backend/.env
```

As variáveis do `.env` estão descritas em [Configuração do ambiente](docs/desenvolvimento/configuracao-env.md).

### Desenvolvimento

```bash
npm run dev
```

Sobe o backend (`http://localhost:3000`), o frontend (`http://localhost:5173`) e abre o Electron assim que os dois respondem.

| Script | Uso |
| --- | --- |
| `npm run dev` | Stack completa com Electron |
| `npm run dev:test` | Apenas backend + frontend, no navegador |
| `npm run dev:backend` / `dev:frontend` | Cada parte isoladamente |

## Testes e qualidade

```bash
npm test             # testes unitários do backend (Jest)
npm run e2e          # sobe a stack de teste e roda o Playwright
npm run e2e:ui       # Playwright em modo interativo
npm run lint         # ESLint no backend e no frontend
```

## Build e distribuição

```bash
npm run package:win      # instalador NSIS + versão portátil (x64)
npm run package:linux
npm run package:mac
```

O pacote inclui o runtime do Node e os módulos nativos recompilados para o Electron. Os artefatos ficam em `electron/release/`. Passo a passo, checklist e solução de problemas: [Build e distribuição](docs/desenvolvimento/electron/build.md).

As versões são marcadas com tags `vX.Y.Z`.

## Docker

Alternativa ao Electron para rodar backend e frontend em containers. Os comandos estão no `Makefile` (`make help` lista todos):

```bash
make up        # produção: backend em :3000, frontend (Nginx) em :8088
make dev       # desenvolvimento com hot-reload
make test      # testes unitários dentro do container
make db-backup # backup do banco para ./backups/
```

## Estrutura do repositório

```text
├── backend/        API NestJS
│   └── src/        backup, boletos, clientes, cnab, contratos, database,
│                   empresa, exportacao, health, terrenos, common, config
├── frontend/       Interface React (src/pages, components, services, hooks)
│   └── e2e/        Testes Playwright
├── electron/       Processo principal, preload e scripts de empacotamento
├── scripts/        Utilitários (stack de E2E etc.)
└── docs/           Documentação técnica e guias
```

## Documentação

A documentação completa está em [`docs/`](docs/README.md):

- [Índice da documentação](docs/README.md)
- [Referência rápida](docs/referencia-rapida.md): endpoints, queries e checklist
- [Guias CNAB](docs/cnab/guias/README.md) e [especificações Sicoob](docs/cnab/especificacoes/sicoob-cnab240.md)
- [Reajustes de contratos](docs/contratos/reajustes/README.md)
- [Debug do Electron](docs/desenvolvimento/electron/debug.md)

## Licença

Todos os direitos reservados
