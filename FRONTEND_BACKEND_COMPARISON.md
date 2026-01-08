# Comparação Frontend vs Backend - Endpoints

Este documento compara os endpoints disponíveis no backend com os serviços/hooks implementados no frontend.

## ✅ Endpoints Implementados no Frontend

### Clientes (`/cadastro-contratual`)
- ✅ `POST /cadastro-contratual` - Criar cliente
- ✅ `GET /cadastro-contratual` - Listar todos
- ✅ `GET /cadastro-contratual/:id` - Buscar por ID
- ✅ `PATCH /cadastro-contratual/:id` - Atualizar
- ✅ `DELETE /cadastro-contratual/:id` - Excluir

**Serviço:** `cadastro-contratual.service.ts`  
**Hook:** `useCadastroContratual.ts`

### Terrenos (`/terrenos`)
- ✅ `POST /terrenos` - Criar terreno
- ✅ `GET /terrenos` - Listar todos
- ✅ `GET /terrenos/:id` - Buscar por ID
- ✅ `PATCH /terrenos/:id` - Atualizar
- ✅ `DELETE /terrenos/:id` - Excluir

**Serviço:** `terrenos.service.ts`  
**Hook:** `useTerrenos.ts`

### Contratos (`/contratos`)
- ✅ `POST /contratos` - Criar contrato
- ✅ `GET /contratos` - Listar todos
- ✅ `GET /contratos/:id` - Buscar por ID
- ✅ `PATCH /contratos/:id` - Atualizar
- ✅ `DELETE /contratos/:id` - Excluir

**Serviço:** `contratos.service.ts`  
**Hook:** `useContratos.ts`

### Boletos (`/boletos`)
- ✅ `GET /boletos` - Listar todos (com filtros)
- ✅ `GET /boletos/:id` - Buscar por ID
- ✅ `GET /boletos/contrato/:contrato_id` - Buscar por contrato
- ✅ `PATCH /boletos/:id` - Atualizar
- ✅ `POST /boletos/:id/gerar-codigo-barras` - Gerar código de barras

**Serviço:** `boletos.service.ts`  
**Hook:** `useBoletos.ts`

### Exportação (`/exportacao`)
- ✅ `GET /exportacao/clientes` - Exportar clientes
- ✅ `GET /exportacao/terrenos` - Exportar terrenos
- ✅ `GET /exportacao/contratos` - Exportar contratos
- ✅ `GET /exportacao/boletos` - Exportar boletos (com filtros)
- ✅ `GET /exportacao/relatorio-completo` - Exportar relatório completo

**Serviço:** `exportacao.service.ts`  
**Uso:** Direto nas páginas (não tem hook)

## ✅ Endpoints Totalmente Implementados

### CNAB (`/cnab`)
- ✅ `POST /cnab/remessa/gerar` - **Totalmente implementado**
- ✅ `POST /cnab/retorno/importar` - **Totalmente implementado**

**Serviço:** `cnab.service.ts` ✅  
**Hook:** `useCNAB.ts` ✅  
**Página:** `CNAB.tsx` ✅ (implementação completa com modais para gerar remessa e importar retorno)

**Nota:** O sistema CNAB está configurado para trabalhar exclusivamente com:
- **Formato:** CNAB 240
- **Banco:** Sicoob (código 756)
- O backend usa o Sicoob como padrão, mas permite especificar outro código de banco (embora apenas Sicoob esteja implementado)

## 📋 Resumo

### Total de Endpoints no Backend: 25
- ✅ **25 implementados completamente** (100%)
- ⚠️ **0 parcialmente implementados** (0%)

### Funcionalidades Opcionais (Não Críticas)

1. **Funcionalidade de Gerar Código de Barras na UI:**
   - Botão/ação na página de boletos para gerar código de barras
   - Feedback visual após geração
   - **Nota:** O endpoint já existe e está implementado no serviço, falta apenas adicionar o botão na interface

## 🎯 Status Atual

1. ✅ **CEP implementado** - Busca automática de endereço por CEP
2. ✅ **Página CNAB completa** - Modais para gerar remessa e importar retorno
3. ✅ **Hook `useCNAB`** - Criado e funcionando
4. ✅ **Campos do cônjuge** - Implementados no formulário de cliente
5. ⏳ **Botão "Gerar Código de Barras"** - Endpoint implementado, falta apenas botão na UI (opcional)

