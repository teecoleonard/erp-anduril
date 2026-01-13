# 📊 Exportação Automática de Excel

## Visão Geral

O sistema implementa exportação automática de arquivos Excel que são salvos em uma pasta configurável e atualizados automaticamente sempre que há mudanças no banco de dados.

---

## 🎯 Funcionalidades

### 1. Configuração de Pasta

- **Localização**: Dashboard → Seção "Exportação Automática de Excel"
- **Como configurar**:
  1. Clique em "Escolher Pasta"
  2. Selecione a pasta onde os arquivos Excel devem ser salvos
  3. Os arquivos serão salvos automaticamente após a configuração

### 2. Arquivos Gerados

Os seguintes arquivos são gerados automaticamente na pasta configurada:

- `clientes_YYYY-MM-DD.xlsx` - Lista completa de clientes
- `terrenos_YYYY-MM-DD.xlsx` - Lista completa de terrenos
- `contratos_YYYY-MM-DD.xlsx` - Lista completa de contratos
- `boletos_YYYY-MM-DD.xlsx` - Lista completa de boletos
- `relatorio_completo_YYYY-MM-DD.xlsx` - Relatório completo com todas as abas

**Nota**: A data no nome do arquivo é atualizada diariamente (formato: YYYY-MM-DD)

### 3. Atualização Automática

Os arquivos são atualizados automaticamente quando:

- **Mudanças no banco de dados**: Qualquer operação POST, PUT, PATCH ou DELETE
- **Inicialização do backend**: Se a pasta estiver configurada, arquivos são gerados na inicialização
- **Configuração de pasta**: Atualização imediata ao configurar a pasta pela primeira vez

### 4. Otimizações

- **Limite de frequência**: Máximo 1 atualização por segundo (evita sobrecarga)
- **Atualização inteligente**: Apenas atualiza se arquivo não existe ou foi modificado externamente
- **Processamento assíncrono**: Não bloqueia a resposta das requisições HTTP

---

## 🔧 Arquitetura Técnica

### Backend

#### ConfigService (`backend/src/config/config.service.ts`)
- Gerencia configuração da pasta de exportação
- Armazena em `config.json` (AppData/Roaming/erp-anduril/config.json em produção)
- Validação de pasta existente e diretório válido

#### ExportacaoService (`backend/src/exportacao/exportacao.service.ts`)
- Métodos de exportação automática:
  - `exportarTodosAutomaticamente()`: Exporta todos os arquivos
  - `exportarClientesAutomatico()`, `exportarTerrenosAutomatico()`, etc.
  - `salvarArquivoExcel()`: Salva arquivo na pasta configurada
  - `precisaAtualizar()`: Verifica se precisa atualizar
  - `forcarAtualizacao()`: Força atualização imediata

#### ExportacaoInterceptor (`backend/src/exportacao/exportacao.interceptor.ts`)
- Interceptor global que monitora mudanças no banco
- Atualiza arquivos automaticamente após POST, PUT, PATCH, DELETE
- Ignora rotas que não modificam dados relevantes

#### Endpoints

- `GET /config/exportacao-pasta`: Obtém pasta configurada
- `POST /config/exportacao-pasta`: Configura pasta de exportação
  ```json
  {
    "pasta": "C:\\Users\\Usuario\\Documents\\Exportacoes"
  }
  ```
- `POST /exportacao/forcar-atualizacao`: Força atualização imediata

### Frontend

#### Dashboard (`frontend/src/pages/Dashboard/Dashboard.tsx`)
- Interface para configurar pasta de exportação
- Exibe pasta atual configurada
- Lista arquivos que serão salvos automaticamente
- Força atualização imediata ao configurar pasta

#### Electron Integration
- `electronDialogService.showOpenDirectoryDialog()`: Dialog nativo para escolher pasta
- Integrado com o serviço de configuração do backend

---

## 📝 Fluxo de Funcionamento

```mermaid
sequenceDiagram
    participant User as Usuário
    participant Dashboard as Dashboard
    participant Backend as Backend
    participant Config as ConfigService
    participant Export as ExportacaoService
    participant Interceptor as ExportacaoInterceptor
    participant DB as Banco de Dados

    User->>Dashboard: Configura pasta de exportação
    Dashboard->>Backend: POST /config/exportacao-pasta
    Backend->>Config: setExportacaoPasta(pasta)
    Config->>Config: Salva em config.json
    Backend->>Export: forcarAtualizacao()
    Export->>Export: Gera arquivos Excel
    Export->>Export: Salva na pasta configurada
    
    Note over User,DB: Operação normal no sistema
    
    User->>Backend: POST/PUT/PATCH/DELETE (qualquer entidade)
    Backend->>DB: Executa operação
    DB-->>Backend: Confirmação
    Backend->>Interceptor: Intercepta resposta
    Interceptor->>Export: exportarTodosAutomaticamente()
    Export->>Export: Atualiza arquivos Excel
```

---

## ⚙️ Configuração

### Localização do Arquivo de Configuração

- **Produção**: `%APPDATA%\erp-anduril\config.json`
- **Desenvolvimento**: `{projeto}/config.json`

### Estrutura do config.json

```json
{
  "exportacaoPasta": "C:\\Users\\Usuario\\Documents\\Exportacoes"
}
```

---

## 🐛 Troubleshooting

### Arquivos não estão sendo gerados

1. **Verificar se pasta está configurada**:
   - Acesse o Dashboard
   - Verifique se há uma pasta configurada na seção "Exportação Automática de Excel"

2. **Verificar permissões**:
   - Certifique-se de que o backend tem permissão de escrita na pasta configurada

3. **Verificar logs**:
   - Consulte os logs do backend para erros relacionados à exportação

### Arquivos não estão sendo atualizados

1. **Verificar interceptor**:
   - O interceptor está registrado globalmente em `main.ts`
   - Verifique se não há erros nos logs

2. **Forçar atualização**:
   - Use o endpoint `POST /exportacao/forcar-atualizacao` para forçar atualização imediata

### Pasta não pode ser configurada

1. **Verificar se pasta existe**:
   - A pasta deve existir antes de ser configurada
   - O sistema não cria a pasta automaticamente (apenas valida)

2. **Verificar se é um diretório**:
   - O caminho deve apontar para um diretório, não um arquivo

---

## 📊 Benefícios

- ✅ **Automático**: Não precisa exportar manualmente
- ✅ **Atualizado**: Arquivos sempre refletem o estado atual do banco
- ✅ **Centralizado**: Todos os arquivos em uma pasta configurável
- ✅ **Eficiente**: Atualiza apenas quando necessário
- ✅ **Não bloqueante**: Não afeta performance das requisições

---

## 🔄 Mudanças em Relação à Versão Anterior

### Removido
- Botões "Exportar Excel" das páginas (Boletos, Terrenos, Clientes, Contratos)
- Função `handleExportCompleto` do Dashboard

### Adicionado
- Sistema de exportação automática
- Configuração de pasta via Dashboard
- Interceptor para monitorar mudanças
- Atualização automática na inicialização

---

**Última atualização**: Janeiro 2025  
**Versão**: 1.0
