# 📋 PLANO DE AÇÃO - ERP ANDURIL

> **Data da Análise**: 2024  
> **Status**: Análise Completa das Fases 11-15  
> **Versão do Projeto**: 0.1.0

---

## 📊 RESUMO EXECUTIVO

Este documento contém o plano de ação completo baseado na análise geral do projeto ERP Anduril, incluindo bugs encontrados, melhorias sugeridas, documentação faltante e sugestões de refatoração.

### Estatísticas da Análise

- **Total de serviços analisados**: 8
- **Total de controllers**: 6
- **Documentação encontrada**: 3 READMEs
- **Testes encontrados**: 1 arquivo
- **Bugs críticos**: 0
- **Bugs médios**: 2
- **Melhorias sugeridas**: 15+
- **Cobertura de documentação**: ~60%

---

## ✅ PONTOS FORTES DO PROJETO

### 1. Arquitetura Bem Estruturada
- ✅ Separação clara de responsabilidades (services, controllers, DTOs)
- ✅ Uso adequado de injeção de dependência
- ✅ Módulos organizados por domínio

### 2. Documentação
- ✅ READMEs em módulos críticos (Logger, Filters, Backup)
- ✅ Comentários explicativos no código
- ✅ Documentação de fases de desenvolvimento

### 3. Segurança e Validação
- ✅ Validação de CPF/CNPJ com algoritmos oficiais
- ✅ Decorators customizados para validação
- ✅ Exception filters globais
- ✅ Validação de transições de status

### 4. Funcionalidades Implementadas
- ✅ Sistema de logging estruturado (Winston)
- ✅ Backup automático com cron jobs
- ✅ Geração e processamento CNAB 240
- ✅ Exportação para Excel

---

## 🐛 BUGS E PROBLEMAS ENCONTRADOS

### 🔴 CRÍTICO

#### Nenhum bug crítico encontrado
✅ O projeto não apresenta bugs críticos que impeçam o funcionamento básico.

---

### 🟡 MÉDIO

#### 1. Falta de Validação de Dados do Cônjuge no Update ⚠️ **PENDENTE**

**Arquivo**: `backend/src/clientes/cadastro-contratual.service.ts`  
**Linha**: Método `update()` (293-387)

**Problema**: 
No método `update()`, não há validação se o estado civil mudou para "casado" ou "uniao_estavel" e se o nome do cônjuge é obrigatório. A validação existe apenas no método `create()`.

**Impacto**: 
Permite atualizar um cadastro para estado civil "casado" ou "uniao_estavel" sem fornecer o nome do cônjuge, violando regras de negócio.

**Status**: ⚠️ **NÃO IMPLEMENTADO** - Ainda precisa ser corrigido

**Solução**:
```typescript
// Adicionar após linha 313 no método update()
if (updateDto.estado_civil !== undefined) {
  const cadastroAtual = await this.findOne(id);
  const estadoCivilFinal = updateDto.estado_civil ?? cadastroAtual.estado_civil;
  const nomeConjugeFinal = updateDto.nome_do_conjuge ?? cadastroAtual.nome_do_conjuge;
  
  if ((estadoCivilFinal === 'casado' || estadoCivilFinal === 'uniao_estavel') && !nomeConjugeFinal) {
    throw new BadRequestException(
      'Nome do cônjuge/companheiro é obrigatório para casados ou união estável',
    );
  }
}
```

**Prioridade**: Média  
**Estimativa**: 30 minutos

---

#### 2. Falta Tratamento de Erro em Operações de Arquivo ⚠️ **PARCIAL**

**Arquivos**: 
- `backend/src/cnab/remessa/remessa.service.ts`
- `backend/src/cnab/retorno/retorno.service.ts`

**Problema**: 
Operações de leitura/escrita de arquivos não têm tratamento de erro adequado. Se houver falha de permissão, disco cheio, ou arquivo corrompido, o erro pode não ser tratado adequadamente.

**Impacto**: 
Erros de sistema de arquivos podem causar falhas silenciosas ou exceções não tratadas.

**Status**: ⚠️ **PARCIALMENTE IMPLEMENTADO**
- ✅ Verificação de existência de arquivo implementada
- ❌ Falta try-catch completo
- ❌ Falta validação de permissões
- ❌ Falta verificação de espaço em disco
- ❌ Falta tratamento de arquivos corrompidos

**Solução**:
- Adicionar try-catch em métodos que manipulam arquivos
- Adicionar logging adequado
- Validar permissões antes de operações
- Verificar espaço em disco antes de criar arquivos grandes

**Prioridade**: Média  
**Estimativa**: 2 horas

---

### 🟢 BAIXO

#### 3. Uso de `any` em Alguns Lugares

**Arquivos**:
- `backend/src/exportacao/exportacao.service.ts` (linhas 17, 65, 120, etc.)

**Problema**: 
Uso de `any[]` em vez de interfaces tipadas reduz a segurança de tipos e dificulta manutenção.

**Solução**: 
Criar interfaces para os dados exportados:
```typescript
interface ClienteExport {
  id: number;
  nome_completo: string;
  cpf_cnpj: string;
  // ... outros campos
}
```

**Prioridade**: Baixa  
**Estimativa**: 1 hora

---

## 🔧 MELHORIAS SUGERIDAS

### 🔴 ALTA PRIORIDADE

#### 1. Adicionar Paginação nas Listagens

**Problema**: 
Métodos `findAll()` retornam todos os registros sem paginação, o que pode causar problemas de performance com grandes volumes de dados.

**Arquivos Afetados**:
- `backend/src/clientes/cadastro-contratual.service.ts`
- `backend/src/terrenos/terrenos.service.ts`
- `backend/src/contratos/contratos.service.ts`
- `backend/src/boletos/boletos.service.ts`

**Solução Sugerida**:
```typescript
interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

async findAll(page: number = 1, limit: number = 50): Promise<PaginatedResponse<T>> {
  const offset = (page - 1) * limit;
  const data = db.prepare('SELECT * FROM tabela LIMIT ? OFFSET ?').all(limit, offset);
  const total = db.prepare('SELECT COUNT(*) as count FROM tabela').get().count;
  
  return {
    data,
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  };
}
```

**Prioridade**: Alta  
**Estimativa**: 4 horas

---

#### 2. Adicionar Índices Compostos no Banco

**Problema**: 
Algumas queries podem se beneficiar de índices compostos para melhor performance.

**Solução**:
```sql
-- Para consultas de boletos por contrato e status
CREATE INDEX IF NOT EXISTS idx_boletos_contrato_status 
ON boletos(contrato_id, status);

-- Para consultas de contratos por cliente e status
CREATE INDEX IF NOT EXISTS idx_contratos_cliente_status 
ON contratos(cliente_id, status);

-- Para consultas de boletos por vencimento e status
CREATE INDEX IF NOT EXISTS idx_boletos_vencimento_status 
ON boletos(data_vencimento, status);
```

**Arquivo**: `backend/src/database/database.service.ts`  
**Método**: `initTables()` (adicionar após linha 287)

**Prioridade**: Alta  
**Estimativa**: 30 minutos

---

#### 3. Criar README Principal com Instruções de Setup

**Problema**: 
Falta documentação principal do projeto com instruções de instalação, configuração e execução.

**Conteúdo Sugerido**:
- Descrição do projeto
- Pré-requisitos
- Instalação
- Configuração de variáveis de ambiente
- Como executar em desenvolvimento
- Como executar em produção
- Estrutura do projeto
- Scripts disponíveis

**Prioridade**: Alta  
**Estimativa**: 2 horas

---

#### 4. Adicionar Swagger para Documentação de API

**Problema**: 
Não há documentação interativa da API REST.

**Solução**:
```bash
npm install --save @nestjs/swagger swagger-ui-express
```

Adicionar em `main.ts`:
```typescript
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';

const config = new DocumentBuilder()
  .setTitle('ERP Anduril API')
  .setDescription('API REST para sistema ERP Anduril')
  .setVersion('0.1.0')
  .build();
const document = SwaggerModule.createDocument(app, config);
SwaggerModule.setup('api', app, document);
```

**Prioridade**: Alta  
**Estimativa**: 1 hora

---

### 🟡 MÉDIA PRIORIDADE

#### 5. Implementar Cache para Consultas Frequentes

**Sugestão**: 
Implementar cache para:
- Lista de clientes (atualizar quando criar/editar)
- Lista de terrenos disponíveis
- Configurações da empresa

**Tecnologia Sugerida**: 
- Redis (produção)
- Cache em memória (desenvolvimento)

**Prioridade**: Média  
**Estimativa**: 4 horas

---

#### 6. Melhorar Tratamento de Transações

**Problema**: 
Algumas operações complexas não estão em transações, o que pode causar inconsistências.

**Exemplo**: 
`cadastro-contratual.service.ts` - criação de cadastro simplificado deveria estar em transação com o cadastro contratual.

**Solução**:
```typescript
const transaction = db.transaction(() => {
  // Inserir cadastro contratual
  const result = db.prepare('INSERT INTO ...').run(...);
  
  // Criar cadastro simplificado
  db.prepare('INSERT INTO cadastro_simplificado ...').run(...);
  
  return result.lastInsertRowid;
});

const id = transaction();
```

**Prioridade**: Média  
**Estimativa**: 3 horas

---

#### 7. Refatorar Métodos Muito Longos

**Problema**: 
Alguns métodos são muito longos, dificultando manutenção.

**Exemplos**:
- `cadastro-contratual.service.ts` - método `create()` tem 200+ linhas
- `contratos.service.ts` - método `create()` tem 200+ linhas

**Solução**: 
Extrair lógica em métodos privados menores e mais específicos.

**Prioridade**: Média  
**Estimativa**: 6 horas

---

#### 8. Adicionar Mais Testes Unitários

**Status Atual**: 
Existe apenas um arquivo de teste (`cadastro-contratual.service.spec.ts`)

**Sugestão**: 
Adicionar testes para:
- Validação de CPF/CNPJ
- Geração de remessa CNAB
- Cálculo de valores de parcelas
- Transições de status
- Validação de regras de negócio

**Prioridade**: Média  
**Estimativa**: 8 horas

---

### 🟢 BAIXA PRIORIDADE

#### 9. Adicionar Diagramas ER

**Problema**: 
Falta visualização do modelo de dados.

**Solução**: 
Criar diagramas ER usando ferramentas como:
- dbdiagram.io
- draw.io
- PlantUML

**Prioridade**: Baixa  
**Estimativa**: 2 horas

---

#### 10. Criar Guia de Contribuição

**Conteúdo Sugerido**:
- Padrões de código
- Como adicionar novos bancos (CNAB)
- Processo de commit
- Convenções de nomenclatura
- Estrutura de branches

**Prioridade**: Baixa  
**Estimativa**: 2 horas

---

#### 11. Adicionar Métricas de Performance

**Sugestão**: 
Implementar métricas para:
- Tempo de resposta de endpoints
- Queries lentas
- Uso de memória
- Tamanho do banco de dados

**Prioridade**: Baixa  
**Estimativa**: 4 horas

---

#### 12. Implementar Health Checks

**Solução**: 
Adicionar endpoint `/health` que verifica:
- Conexão com banco de dados
- Espaço em disco
- Status dos serviços

**Prioridade**: Baixa  
**Estimativa**: 1 hora

---

## 🚨 PONTOS DE ATENÇÃO

### Segurança

- ✅ Validação de CPF/CNPJ implementada
- ⚠️ **Falta validação de email (formato)** - Adicionar validador customizado
- ✅ Uso de prepared statements (proteção SQL injection)
- ⚠️ **CORS configurado, mas pode ser mais restritivo em produção**

### Performance

- ✅ Índices criados nas tabelas principais
- ⚠️ **Queries `findAll()` podem ser lentas com muitos registros** - Implementar paginação
- ✅ Uso de prepared statements

### Manutenibilidade

- ✅ Código bem organizado
- ✅ Separação de responsabilidades
- ⚠️ **Alguns métodos muito longos** - Refatorar
- ⚠️ **Uso de `any` em alguns lugares** - Substituir por interfaces

---

## 📋 CHECKLIST DE CORREÇÕES PRIORITÁRIAS

### 🔴 Crítico (Fazer Imediatamente)

- [x] Nenhum bug crítico encontrado ✅

### 🟡 Alta Prioridade (Próxima Sprint)

- [ ] **Adicionar validação de estado civil no `update()` de cadastro contratual** ⚠️ **PENDENTE**
  - Status: Não implementado. A validação existe apenas no `create()`, mas não no `update()`
  - Impacto: Permite atualizar para estado civil "casado" ou "uniao_estavel" sem nome do cônjuge
  
- [ ] **Adicionar tratamento de erro em operações de arquivo (remessa/retorno)** ⚠️ **PARCIAL**
  - Status: Existe verificação básica de existência de arquivo, mas falta:
    - Try-catch completo
    - Validação de permissões
    - Verificação de espaço em disco
    - Tratamento de arquivos corrompidos
  
- [x] **Adicionar validação de formato de email nos DTOs** ✅ **CONCLUÍDO**
  - Status: Implementado usando `@IsEmail()` nos DTOs:
    - `create-cadastro-contratual.dto.ts`
    - `create-cadastro-simplificado.dto.ts`
    - `create-cliente.dto.ts`
  
- [ ] **Implementar paginação em todos os `findAll()`** ⚠️ **PENDENTE**
  - Status: Métodos `findAll()` retornam todos os registros sem paginação
  - Arquivos afetados: `cadastro-contratual.service.ts`, `terrenos.service.ts`, `contratos.service.ts`, `boletos.service.ts`
  
- [ ] **Adicionar índices compostos no banco** ⚠️ **PENDENTE**
  - Status: Existem índices simples, mas não índices compostos sugeridos no plano
  - Índices simples existentes: ✅ Muitos índices já criados (cpf_cnpj, status, vencimento, etc.)
  - Índices compostos faltantes: `idx_boletos_contrato_status`, `idx_contratos_cliente_status`, `idx_boletos_vencimento_status`
  
- [x] **Criar README principal com instruções de setup** ✅ **CONCLUÍDO**
  - Status: README.md existe com:
    - Descrição do projeto
    - Arquitetura do sistema
    - Tecnologias utilizadas
    - Estrutura básica
  - Nota: Poderia ter mais detalhes sobre instalação e configuração
  
- [ ] **Adicionar Swagger para documentação de API** ⚠️ **PENDENTE**
  - Status: Não implementado
  - Dependências não instaladas: `@nestjs/swagger`, `swagger-ui-express`

### 🟢 Média Prioridade (Planejar)

- [ ] **Refatorar métodos muito longos** ⚠️ **PENDENTE**
  - Status: Métodos longos ainda existem:
    - `cadastro-contratual.service.ts` - método `create()` tem 200+ linhas
    - `contratos.service.ts` - método `create()` tem 200+ linhas
  
- [ ] **Substituir `any` por interfaces tipadas** ⚠️ **PENDENTE**
  - Status: Ainda há uso de `any[]` em `exportacao.service.ts`
  
- [ ] **Adicionar mais testes unitários** ⚠️ **PENDENTE**
  - Status: Existe apenas 1 arquivo de teste: `cadastro-contratual.service.spec.ts`
  - Faltam testes para:
    - Validação de CPF/CNPJ
    - Geração de remessa CNAB
    - Cálculo de valores de parcelas
    - Transições de status
  
- [ ] **Implementar cache para consultas frequentes** ⚠️ **PENDENTE**
  - Status: Não implementado
  
- [ ] **Melhorar tratamento de transações** ⚠️ **PENDENTE**
  - Status: Operações complexas não estão em transações
  - Exemplo: criação de cadastro simplificado deveria estar em transação com cadastro contratual

### 🔵 Baixa Prioridade (Melhorias Futuras)

- [ ] **Adicionar diagramas ER** ⚠️ **PENDENTE**
  - Status: Não implementado
  
- [ ] **Criar guia de contribuição** ⚠️ **PENDENTE**
  - Status: Não implementado
  
- [ ] **Adicionar métricas de performance** ⚠️ **PENDENTE**
  - Status: Não implementado
  
- [ ] **Implementar health checks** ⚠️ **PENDENTE**
  - Status: Não implementado
  - Endpoint `/health` não existe

---

## 💡 SUGESTÕES DE REFATORAÇÃO

### 1. Extrair Lógica de Validação de Estado Civil

**Arquivo**: `backend/src/clientes/cadastro-contratual.service.ts`

**Solução**:
```typescript
private validarEstadoCivilEConjuge(
  estadoCivil: string | undefined,
  nomeConjuge: string | undefined,
  cadastroAtual?: CadastroContratual,
): void {
  const estadoCivilFinal = estadoCivil ?? cadastroAtual?.estado_civil;
  const nomeConjugeFinal = nomeConjuge ?? cadastroAtual?.nome_do_conjuge;
  
  if ((estadoCivilFinal === 'casado' || estadoCivilFinal === 'uniao_estavel') && !nomeConjugeFinal) {
    throw new BadRequestException(
      'Nome do cônjuge/companheiro é obrigatório para casados ou união estável',
    );
  }
}
```

---

### 2. Criar DTOs de Resposta Padronizados

**Arquivo**: `backend/src/common/dto/paginated-response.dto.ts`

```typescript
export class PaginatedResponseDto<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export class ErrorResponseDto {
  statusCode: number;
  timestamp: string;
  path: string;
  method: string;
  message: string | string[];
  error?: string;
}
```

---

### 3. Adicionar Constantes para Valores Mágicos

**Arquivo**: `backend/src/common/constants/index.ts`

```typescript
export const STATUS_BOLETO = {
  ABERTO: 'aberto',
  LIQUIDADO: 'liquidado',
  CANCELADO: 'cancelado',
  VENCIDO: 'vencido',
} as const;

export const STATUS_CONTRATO = {
  ATIVO: 'ativo',
  INATIVO: 'inativo',
  CANCELADO: 'cancelado',
  FINALIZADO: 'finalizado',
} as const;

export const CODIGOS_BANCO = {
  SICOOB: '756',
  BANCO_DO_BRASIL: '001',
  BRADESCO: '237',
} as const;
```

---

### 4. Criar Utilitários Compartilhados

**Arquivo**: `backend/src/common/utils/formatters.ts`

```typescript
export class Formatters {
  static formatarValorMonetario(valor: number): string {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    }).format(valor);
  }

  static formatarData(data: Date | string): string {
    const date = typeof data === 'string' ? new Date(data) : data;
    return new Intl.DateTimeFormat('pt-BR').format(date);
  }

  static formatarCEP(cep: string): string {
    const cepLimpo = cep.replace(/\D/g, '');
    if (cepLimpo.length !== 8) return cep;
    return `${cepLimpo.slice(0, 5)}-${cepLimpo.slice(5)}`;
  }
}
```

---

## 📊 CRONOGRAMA SUGERIDO

### Sprint 1 (Semana 1-2)
- [ ] ⚠️ Adicionar validação de estado civil no update - **PENDENTE**
- [ ] ⚠️ Adicionar tratamento de erro em operações de arquivo - **PARCIAL**
- [x] ✅ Adicionar validação de formato de email - **CONCLUÍDO**
- [ ] ⚠️ Adicionar índices compostos no banco - **PENDENTE**

### Sprint 2 (Semana 3-4)
- [ ] ⚠️ Implementar paginação em todos os findAll() - **PENDENTE**
- [x] ✅ Criar README principal - **CONCLUÍDO**
- [ ] ⚠️ Adicionar Swagger - **PENDENTE**

### Sprint 3 (Semana 5-6)
- [ ] ⚠️ Refatorar métodos muito longos - **PENDENTE**
- [ ] ⚠️ Substituir `any` por interfaces tipadas - **PENDENTE**
- [ ] ⚠️ Melhorar tratamento de transações - **PENDENTE**

### Sprint 4 (Semana 7-8)
- [ ] ⚠️ Adicionar mais testes unitários - **PENDENTE**
- [ ] ⚠️ Implementar cache (opcional) - **PENDENTE**
- [ ] ⚠️ Adicionar diagramas ER - **PENDENTE**

---

## 📝 NOTAS FINAIS

### Conclusão

O projeto está **bem estruturado e funcional**. Os principais pontos a abordar são:

1. ✅ Validação de estado civil no update
2. ✅ Paginação nas listagens
3. ✅ Documentação de API (Swagger)
4. ✅ Mais testes unitários

O código segue boas práticas e está preparado para escalar. As melhorias sugeridas são incrementais e não bloqueiam o uso em produção.

### Próximos Passos

1. Revisar este plano de ação com a equipe
2. Priorizar itens conforme necessidade do negócio
3. Criar issues no sistema de controle de versão
4. Atribuir responsáveis para cada item
5. Estabelecer prazos e marcos

---

**Última Atualização**: 2024-12-XX  
**Próxima Revisão**: Após implementação das correções de alta prioridade

---

## 📊 RESUMO DO STATUS ATUAL

### ✅ Concluído (2/7 itens de alta prioridade)
- ✅ Validação de formato de email nos DTOs
- ✅ README principal com instruções básicas

### ⚠️ Parcial (1/7 itens de alta prioridade)
- ⚠️ Tratamento de erro em operações de arquivo (verificação básica existe, mas falta tratamento completo)

### ❌ Pendente (4/7 itens de alta prioridade)
- ❌ Validação de estado civil no update
- ❌ Paginação em todos os findAll()
- ❌ Índices compostos no banco
- ❌ Swagger para documentação de API

### 📈 Progresso Geral
- **Alta Prioridade**: 2/7 concluídos (28.5%)
- **Média Prioridade**: 0/5 concluídos (0%)
- **Baixa Prioridade**: 0/4 concluídos (0%)
- **Total Geral**: 2/16 itens concluídos (12.5%)

