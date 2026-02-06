# Documentação de Mudanças - ERP Sistema

Data: Fevereiro 2026

---

## 📋 Resumo Executivo

Este documento descreve as principais mudanças implementadas no sistema ERP, organizadas por funcionalidade. As alterações incluem novos campos de modelo, melhorias na interface do usuário, e otimizações nas comunicações entre processos.

---

## 🎯 Mudanças por Funcionalidade

### 1. Adição do Campo "Custo" aos Modelos

**Escopo:** Modelos de Terreno e Contrato

#### Alterações Implementadas:
- **Backend (Modelos)**
  - Adicionado campo `custo` na entidade `terreno`
  - Adicionado campo `custo` na entidade `contrato`
  - Implementada validação adequada nos DTOs (Data Transfer Objects)

- **Backend (Validação)**
  - Schemas validados para garantir integridade dos dados
  - Validação de tipo e formato dos valores de custo

- **Serviços**
  - Atualizado serviço de `exportacao` para incluir o campo `custo` nos dados exportados
  - Garantida compatibilidade com relatórios e integrações externas

- **Frontend (Formulários)**
  - Modificados formulários de Terreno para aceitar entrada do campo `custo`
  - Modificados formulários de Contrato para aceitar entrada do campo `custo`
  - Implementados campos de input com validação de formato monetário

#### Impacto:
- Rastreamento mais preciso de custos associados a terrenos e contratos
- Melhor visibilidade financeira dos projetos

---

### 2. Ajuste Manual da Data de Vencimento para Contratos

**Escopo:** Funcionalidade de Contratos Especiais

#### Alterações Implementadas:
- **Lógica de Negócio**
  - Adicionada funcionalidade para aplicar ajustes manuais na data de vencimento de contratos especiais
  - Implementada validação de datas e regras de negócio

- **Interface do Usuário**
  - Criado novo modal para ajuste manual de datas
  - Modal inclui:
    - Campo de seleção/entrada de nova data
    - Validação em tempo real
    - Tratamento de erros e mensagens de sucesso

- **Página de Contratos**
  - Adicionadas opções de ajuste manual baseadas no tipo de contrato
  - Contratos especiais agora exibem ação de "Ajustar Data de Vencimento"
  - Contratos regulares mantêm cálculo automático

#### Fluxo de Validação:
```
User selects contract → Modal opens → Input new date → Validation → 
Apply changes → Success/Error message → Form updates
```

#### Impacto:
- Maior flexibilidade na gestão de contratos especiais
- Possibilidade de ajustes manuais quando necessário
- Rastreamento de alterações realizadas

---

### 3. Otimização da Comunicação IPC para Links Externos

**Escopo:** Integração Electron Desktop

#### Alterações Implementadas:
- **IPC Handler (Main Process)**
  - Implementado handler de IPC para abrir URLs externas
  - Handler chamado: `openExternal`
  - Usa API nativa do Electron para abrir links no navegador padrão

- **API Electron (Preload)**
  - Exposto método `openExternal` no contexto seguro do Electron
  - Permite que o processo de renderização abra links de forma segura
  - Implementadas verificações de segurança

#### Uso:
```typescript
// No renderer process
window.electronAPI.openExternal(url);
```

#### Impacto:
- Aberturas de links mais seguras e confiáveis
- Melhor experiência do usuário
- Conformidade com práticas de segurança do Electron

---

### 4. Correção: Atualização de Tipos Booleanos no Formulário de Cliente

**Escopo:** Formulários e Schemas de Cliente

#### Alterações Implementadas:
- **Mudança de Tipo de Dado**
  - Campo `regime_diferente_de_comunhao_parcial`: string → **boolean**
  - Campo `uniao_estavel`: string → **boolean**

- **Impacto nos Arquivos:**
  - cliente.form.tsx: Atualizado para usar checkboxes em vez de selects
  - cliente.schema.ts/zod: Schema revisado para validar booleanos
  - Banco de dados: Campos migrados para tipo BOOLEAN

- **Validação**
  - Implementada validação apropriada para campos booleanos
  - Garantida compatibilidade com dados existentes

#### Benefícios:
- Interface mais intuitiva (checkboxes ao invés de dropdowns)
- Dados mais semanticamente corretos
- Validação mais robusta

---

### 5. Limpeza e Melhorias de Estilos

**Escopo:** Estilos CSS e Componentes de Formulário

#### Alterações Implementadas:
- **Remoção de Estilos Não Utilizados**
  - Identificados e removidos estilos relacionados a itens de checkbox não utilizados
  - Limpeza de código CSS para melhor manutenibilidade

- **Melhorias na Aparência de Checkboxes**
  - Atualizado estilo dos checkboxes em toda a aplicação
  - Melhorada consistência visual
  - Melhorado contraste e acessibilidade

- **Aplicação das Mudanças**
  - Estilos atualizados em:
    - Formulários globais (global.css)
    - Componentes específicos (ContratoForm, ClienteForm, etc.)
    - Modais e outros elementos UI

#### Benefícios:
- Código CSS mais limpo e mantível
- Melhor experiência visual do usuário
- Melhor acessibilidade

---

## 📁 Arquivos Afetados

### Backend
```
/src/models/
  - terreno.model.ts (adição campo custo)
  - contrato.model.ts (adição campo custo)

/src/dtos/
  - terreno.dto.ts (validação)
  - contrato.dto.ts (validação)

/src/services/
  - exportacao.service.ts (atualização de export)

/src/schemas/
  - terreno.schema.ts
  - contrato.schema.ts
```

### Frontend
```
/src/components/
  - ContratoForm/ContratoForm.tsx
  - ContratoForm/ContratoForm.css (reorganização grid)
  - TerrenoForm/TerrenoForm.tsx
  - ClienteForm/ClienteForm.tsx
  - AjusteDataVencimentoModal/*.tsx (NOVO)

/src/schemas/
  - cliente.schema.ts (tipos booleanos)
  - contrato.schema.ts (campo custo)
  - terreno.schema.ts (campo custo)

/src/styles/
  - global.css (limpeza de estilos)
  - checkbox styles (melhorias)

/src/pages/
  - Contratos/Contratos.tsx (opções de ajuste)
```

### Electron
```
/electron/
  - main.ts (IPC handler openExternal)
  - preload.ts (API exposta)
```

---

## ✅ Testes Recomendados

### Funcionalidade de Custo
- [ ] Criar novo terreno com campo custo
- [ ] Editar terreno e atualizar custo
- [ ] Criar novo contrato com campo custo
- [ ] Validar exportação de dados com custo
- [ ] Verificar cálculos financeiros com custo

### Ajuste de Data de Vencimento
- [ ] Abrir modal para contrato especial
- [ ] Validar datas futuras
- [ ] Testar datas inválidas (passadas, formatação)
- [ ] Confirmar alteração e verificar atualização
- [ ] Verificar contratos regulares (sem opção de ajuste)

### Comunicação IPC
- [ ] Clicar em link externo no formulário
- [ ] Verificar se abre no navegador padrão
- [ ] Testar URLs inválidas
- [ ] Validar segurança (caracteres especiais)

### Tipos Booleanos Cliente
- [ ] Marcar/desmarcar checkbox de regime diferente
- [ ] Marcar/desmarcar checkbox de união estável
- [ ] Criar novo cliente com validação
- [ ] Editar cliente existente
- [ ] Exportar dados e verificar valores booleanos

### Estilos
- [ ] Verificar aparência de checkboxes em todos os formulários
- [ ] Testar responsividade
- [ ] Validar acessibilidade (contraste, navegação)

---

## 🚀 Plano de Deploy

1. **Desenvolvimento:** Validar localmente todas as mudanças
2. **Testes:** Executar suite de testes automatizados
3. **Staging:** Deploy em ambiente de homologação
4. **Validação:** Validação funcional com stakeholders
5. **Produção:** Deploy em ambiente de produção com backup

---

## 📝 Notas Importantes

- Campos de `custo` permitem valores decimais (até 2 casas)
- Validação de datas de vencimento respeita regras de negócio
- Links abertos pelo IPC mantêm a aplicação em primeiro plano
- Tipos booleanos são retrocompatíveis com dados antigos via migração

---

## 👥 Responsáveis

- **Backend:** Equipe de Backend
- **Frontend:** Equipe de Frontend
- **Desktop (Electron):** Equipe de Desktop
- **Testes:** QA Team

---

**Versão do Documento:** 1.0  
**Última Atualização:** Fevereiro 2026  
**Status:** Completo
