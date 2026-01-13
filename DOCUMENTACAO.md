# 📚 Índice de Documentação - ERP Anduril

Este documento serve como índice centralizado de toda a documentação do projeto ERP Anduril.

---

## 📖 Documentação Principal

### [README.md](README.md)
**Visão geral completa do projeto**
- Objetivo e características principais
- Arquitetura do sistema
- Tecnologias utilizadas
- Estrutura do projeto
- Instalação e desenvolvimento
- Funcionalidades implementadas
- Status do projeto

**Leia primeiro para entender o projeto como um todo.**

---

## 🔧 Documentação Técnica

### Backend

#### [backend/DOCUMENTACAO_BANCO_DADOS.md](backend/DOCUMENTACAO_BANCO_DADOS.md)
**Estrutura completa do banco de dados SQLite**
- Esquema de todas as tabelas
- Relacionamentos entre entidades
- Índices e otimizações
- Migrations e histórico de mudanças

#### [backend/ESPECIFICACOES_SICOOB_IMPLEMENTADAS.md](backend/ESPECIFICACOES_SICOOB_IMPLEMENTADAS.md)
**Especificações CNAB 240 Sicoob implementadas**
- Layout de remessa CNAB 240
- Layout de retorno CNAB 240
- Segmentos implementados
- Validações e regras de negócio

#### [backend/FASE_7_SUMARIO.md](backend/FASE_7_SUMARIO.md)
**Resumo da implementação do módulo CNAB**
- Histórico de desenvolvimento
- Decisões de arquitetura
- Estrutura de módulos

### Frontend

A documentação do frontend está integrada no código através de:
- TypeScript types e interfaces
- Comentários JSDoc nos componentes
- Schemas Zod para validação

### Electron

#### [electron/BUILD.md](electron/BUILD.md)
**Guia de build e empacotamento**
- Como compilar o Electron
- Configuração de build
- Empacotamento para Windows

#### [electron/DEBUG.md](electron/DEBUG.md)
**Guia de debug**
- Como debugar o Electron
- Logs e troubleshooting
- Ferramentas úteis

---

## 📋 Documentação de Funcionalidades

### Sistema de Backup

#### [SISTEMA_BACKUP.md](SISTEMA_BACKUP.md)
**Guia completo do sistema de backup**
- Como usar (interface e API)
- Funcionamento automático
- Endpoints disponíveis
- Histórico de mudanças (v2.0)
- Configuração e localização

### CNAB 240

#### [IMPLEMENTACAO_RETORNO_CNAB.md](IMPLEMENTACAO_RETORNO_CNAB.md)
**Implementação do processamento de retorno CNAB**
- Como funciona o processamento de retornos
- Atualização automática de status
- Estrutura de dados

### Exportação Excel

#### [EXPORTACAO_AUTOMATICA.md](EXPORTACAO_AUTOMATICA.md)
**Sistema de exportação automática de arquivos Excel**
- Configuração de pasta de exportação via Dashboard
- Atualização automática quando há mudanças no banco de dados
- Arquivos salvos automaticamente: clientes, terrenos, contratos, boletos e relatório completo
- Documentação completa: Ver [EXPORTACAO_AUTOMATICA.md](EXPORTACAO_AUTOMATICA.md)
- Histórico: Ver [FASES-DESENVOLVIMENTO.md](FASES-DESENVOLVIMENTO.md) - Fase 8.2

---

## 🚀 Documentação de Desenvolvimento

### Melhorias de Código

#### [PROGRESS_CODE_QUALITY.md](PROGRESS_CODE_QUALITY.md)
**Melhorias de qualidade de código implementadas**
- Validação de paths IPC
- Conversão para async IO
- Preservação de ordem de boletos

### Remapeamento de Estruturas

#### [REMAPEAMENTO_TERRENOS.md](REMAPEAMENTO_TERRENOS.md)
**Plano detalhado do remapeamento de terrenos**
- Análise do problema
- Plano de migração
- Comparação antes/depois

#### [RESUMO_REMAPEAMENTO_TERRENOS.md](RESUMO_REMAPEAMENTO_TERRENOS.md)
**Resumo executivo do remapeamento de terrenos**
- Mudanças implementadas
- Estrutura final
- Validação completa (backend + frontend)
- Validação de payloads com Zod
- Consistência de UX (notificações)

#### [ASYNC_IO_CONVERSION.md](ASYNC_IO_CONVERSION.md)
**Conversão para Async IO**
- Motivação e benefícios
- Mudanças implementadas
- Comparação antes/depois
- Métricas de performance

### Histórico de Desenvolvimento

#### [FASES-DESENVOLVIMENTO.md](FASES-DESENVOLVIMENTO.md)
**Histórico completo das fases de desenvolvimento**
- Fase 1: Setup inicial
- Fase 2: Configuração do backend
- Fase 3-7: Implementação de módulos
- Evolução do projeto
- ✅ **Validado contra código atual** - Consulte [VALIDACAO_FASES.md](VALIDACAO_FASES.md)

---

## 📂 Documentação por Módulo

### Backend

#### Módulo de Backup
- `backend/src/backup/README.md` - Documentação do módulo de backup
- `backend/src/backup/backup.service.ts` - Serviço principal
- `backend/src/backup/backup.controller.ts` - Endpoints REST

#### Módulo de CNAB
- `backend/src/cnab/` - Implementação CNAB 240
- `backend/src/cnab/remessa/` - Geração de remessas
- `backend/src/cnab/retorno/` - Processamento de retornos

#### Módulo de Boletos
- `backend/src/boletos/` - Gestão de boletos
- Geração manual (por contrato, múltiplos, mês/ano, intervalo)
- Liquidação manual

#### Outros Módulos
- `backend/src/clientes/` - Cadastro contratual
- `backend/src/contratos/` - Gestão de contratos
- `backend/src/terrenos/` - Gestão de terrenos
- `backend/src/empresa/` - Dados da empresa
- `backend/src/exportacao/` - Exportação Excel (automática e manual)
- `backend/src/config/` - Configurações do sistema (pasta de exportação, etc.)

### Frontend

#### Páginas Principais
- `frontend/src/pages/Dashboard/` - Dashboard com estatísticas
- `frontend/src/pages/Clientes/` - Gestão de clientes
- `frontend/src/pages/Contratos/` - Gestão de contratos
- `frontend/src/pages/Terrenos/` - Gestão de terrenos
- `frontend/src/pages/Boletos/` - Gestão de boletos
- `frontend/src/pages/CNAB/` - CNAB (remessas e retornos)
- `frontend/src/pages/Empresa/` - Dados da empresa
- `frontend/src/pages/BancoDados/` - Gerenciamento de banco
- `frontend/src/pages/Admin/` - Painel administrativo

#### Componentes
- `frontend/src/components/` - Componentes reutilizáveis
- Formulários, modais, tabelas, etc.

### Electron

#### Arquivos Principais
- `electron/main.ts` - Processo principal do Electron
- `electron/preload.ts` - Script de preload
- `electron/src/utils/file-validation.ts` - Validação de paths IPC

---

## 🔍 Como Encontrar Informações

### Preciso entender a arquitetura geral
→ Leia [README.md](README.md)

### Preciso entender o banco de dados
→ Leia [backend/DOCUMENTACAO_BANCO_DADOS.md](backend/DOCUMENTACAO_BANCO_DADOS.md)

### Preciso entender CNAB 240
→ Leia [backend/ESPECIFICACOES_SICOOB_IMPLEMENTADAS.md](backend/ESPECIFICACOES_SICOOB_IMPLEMENTADAS.md)

### Preciso usar o sistema de backup
→ Leia [SISTEMA_BACKUP.md](SISTEMA_BACKUP.md)

### Preciso entender melhorias de código
→ Leia [PROGRESS_CODE_QUALITY.md](PROGRESS_CODE_QUALITY.md)

### Preciso usar exportação automática de Excel
→ Leia [EXPORTACAO_AUTOMATICA.md](EXPORTACAO_AUTOMATICA.md)

### Preciso entender o histórico de desenvolvimento
→ Leia [FASES-DESENVOLVIMENTO.md](FASES-DESENVOLVIMENTO.md)

### Preciso debugar o Electron
→ Leia [electron/DEBUG.md](electron/DEBUG.md)

### Preciso fazer build do Electron
→ Leia [electron/BUILD.md](electron/BUILD.md)

---

## 📝 Convenções de Documentação

### Estrutura de Documentos
- Títulos principais: `# Título`
- Seções: `## Seção`
- Subseções: `### Subseção`
- Listas de tarefas: `- [ ]` ou `- [x]`
- Código: Blocos de código com syntax highlighting
- Emojis: Usados para melhor visualização (opcional)

### Atualização
- Documentação deve ser atualizada quando o código muda
- Versão do documento no final de cada arquivo
- Data da última atualização

---

## ✅ Status da Documentação

| Documento | Status | Última Atualização |
|-----------|--------|-------------------|
| README.md | ✅ Atualizado | Janeiro 2025 |
| DOCUMENTACAO.md | ✅ Atualizado | Janeiro 2025 |
| PROGRESS_CODE_QUALITY.md | ✅ Atualizado | Janeiro 2025 |
| SISTEMA_BACKUP.md | ✅ Atualizado | Janeiro 2025 |
| ASYNC_IO_CONVERSION.md | ✅ Atualizado | Janeiro 2025 |
| backend/DOCUMENTACAO_BANCO_DADOS.md | ✅ Atualizado | Janeiro 2025 |
| backend/ESPECIFICACOES_SICOOB_IMPLEMENTADAS.md | ✅ Atualizado | - |
| REMAPEAMENTO_TERRENOS.md | ✅ Atualizado | Janeiro 2025 |
| RESUMO_REMAPEAMENTO_TERRENOS.md | ✅ Atualizado | Janeiro 2025 |
| EXPORTACAO_AUTOMATICA.md | ✅ Atualizado | Janeiro 2025 |
| CODE_REVIEW_EXPORTACAO_AUTOMATICA.md | ✅ Atualizado | Janeiro 2025 |

---

**Última atualização do índice**: Janeiro 2025  
**Mantido por**: Equipe de Desenvolvimento
