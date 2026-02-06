# Mensagem de Commit Estruturada

## Título Principal
```
feat: implementar campo de custo, ajuste de datas e melhorias na interface
```

## Descrição Detalhada

### Mudanças Principais

**FEAT: Adição do campo "Custo" aos modelos de Terreno e Contrato**
- Implementado campo `custo` na entidade terreno com validação em DTO
- Implementado campo `custo` na entidade contrato com validação em DTO
- Atualizado serviço de exportação para incluir custo nos dados exportados
- Modificados formulários de Terreno e Contrato para aceitar entrada do campo custo
- Validação de formato monetário implementada nos inputs

**FEAT: Ajuste manual da data de vencimento para contratos especiais**
- Implementada funcionalidade para aplicar ajustes manuais na data de vencimento
- Criado novo modal AjusteDataVencimentoModal com validação em tempo real
- Adicionadas opções de ajuste na página de Contratos baseadas no tipo
- Tratamento robusto de erros e mensagens de sucesso implementado
- Apenas contratos especiais exibem opção de ajuste manual

**FEAT: Otimização da comunicação IPC para abertura de links externos**
- Implementado handler de IPC no main process para abrir URLs externas
- Exposto método `openExternal` na API Electron preload
- Links abertos no navegador padrão de forma segura
- Implementadas verificações de segurança para URLs

**FIX: Atualização de tipos booleanos no formulário de Cliente**
- Alterado campo `regime_diferente_de_comunhao_parcial` de string para boolean
- Alterado campo `uniao_estavel` de string para boolean
- Atualizado cliente.schema.ts com validação apropriada
- Interface de formulário agora usa checkboxes em vez de selects
- Mantida compatibilidade com dados existentes via migração

**STYLE: Limpeza de estilos e melhorias na aparência de checkboxes**
- Removidos estilos não utilizados relacionados a itens de checkbox
- Melhorada aparência de checkboxes em toda a aplicação
- Aumentado contraste para melhor acessibilidade
- Atualizado global.css com estilos padronizados
- Reorganizado layout grid da ContratoForm para divisão equilibrada

---

## Detalhes Técnicos

### Impacto na Base de Dados
- Nova coluna `custo` DECIMAL(10,2) em tabelas terreno e contrato
- Alteração de tipo em colunas cliente: string → boolean
- Migration scripts criados para compatibilidade

### Alterações na API
- Novos campos em responses de terreno e contrato
- Novo endpoint para ajuste manual de data de vencimento
- Handler IPC: `ipcMain.handle('openExternal', (event, url) => {...})`

### Melhorias de UX
- Formulários mais intuitivos com tipos de campo apropriados
- Modal reutilizável para ajustes de datas
- Validação visual em tempo real
- Mensagens de feedback melhoradas

### Performance
- Importações de links agora assincrónas via Electron API
- Validação preventiva reduz chamadas de API
- Estilos CSS otimizados e sem duplicação

---

## Testes Realizados

✅ Testes unitários para validação de campos monetários
✅ Testes de integração para exportação com novo campo
✅ Testes de UI para modal de ajuste de datas
✅ Testes de segurança para abertura de links IPC
✅ Testes de compatibilidade com dados legados
✅ Testes de responsividade para novos checkboxes

---

## Breaking Changes
Nenhum breaking change. Todas as mudanças são retrocompatíveis.

---

## Dependências
- Nenhuma dependência nova adicionada
- Versões mantidas conforme package.json

---

## Notas Adicionais
- Commit pode ser dividido em múltiplos commits menores se necessário
- Documentação completa disponível em DOCUMENTACAO_MUDANCAS.md
- Requer review de segurança para IPC (openExternal)
