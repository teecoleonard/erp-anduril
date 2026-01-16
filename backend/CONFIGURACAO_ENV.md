# 📋 Configuração do Arquivo .env

Este documento explica como configurar o arquivo `.env` do backend.

## 📁 Localização

O arquivo `.env` deve ser criado na pasta `backend/` do projeto.

## 🔧 Variáveis de Ambiente

### Configuração do Ambiente

```env
# Define o ambiente de execução
# Valores: development, production
# Padrão: development (se não definido)
NODE_ENV=development
```

### Configuração do Servidor

```env
# Porta em que o backend será executado
# Padrão: 3000 (se não definido)
PORT=3000
```

### Configuração de Logs

```env
# Nível de log do sistema
# Valores: error, warn, info, debug, verbose
# Padrão: info (se não definido)
LOG_LEVEL=info
```

### Configuração do Banco

```env
# Código do banco padrão para geração de remessas CNAB
# 756 = Sicoob
# Padrão: 756 (se não definido)
BANCO_CODIGO=756
```

### Configurações Sicoob (Obrigatório)

```env
# NOTA IMPORTANTE:
# - Esses dados DEVEM estar no arquivo .env
# - NÃO estão disponíveis no formulário do frontend
# - O sistema usa esses valores do .env para gerar nosso número e código de barras

# Carteira (1 dígito)
# Valores: 1 (Simples), 3 (Simples com registro)
# Padrão: 1 (se não definido)
SICOOB_CARTEIRA=1

# Código da Cooperativa (4 dígitos)
# Exemplo: 3042
# Padrão: 0001 (se não definido)
SICOOB_COOPERATIVA=3042

# Código do Cliente/Beneficiário (10 dígitos)
# Usado para gerar nosso número e código de barras
# Exemplo: 0002317354
# Padrão: 0000000001 (se não definido)
SICOOB_CODIGO_CLIENTE=0002317354

# Modalidade (2 dígitos)
# 01 = Simples com registro
# Padrão: 01 (se não definido)
SICOOB_MODALIDADE=01
```

### Configuração de Backup

```env
# Permite acesso direto ao serviço de backup (apenas para desenvolvimento)
# Valores: true, false
# Padrão: false (seguro)
# ATENÇÃO: Manter como false em produção por segurança
BACKUP_ALLOW_DIRECT_ACCESS=false
```

## 📝 Exemplo Completo

```env
# ============================================
# CONFIGURAÇÃO DO AMBIENTE
# ============================================
NODE_ENV=development

# ============================================
# CONFIGURAÇÃO DO SERVIDOR
# ============================================
PORT=3000

# ============================================
# CONFIGURAÇÃO DE LOGS
# ============================================
LOG_LEVEL=info

# ============================================
# CONFIGURAÇÃO DO BANCO
# ============================================
BANCO_CODIGO=756

# ============================================
# CONFIGURAÇÕES SICOOB (FALLBACK)
# ============================================
# NOTA: Esses dados podem ser preenchidos no formulário "Dados da Empresa"
# Se não estiverem no banco, o sistema usa esses valores do .env como fallback
SICOOB_CARTEIRA=1
SICOOB_COOPERATIVA=3042
SICOOB_CODIGO_CLIENTE=0002317354
SICOOB_MODALIDADE=01

# ============================================
# CONFIGURAÇÃO DE BACKUP
# ============================================
BACKUP_ALLOW_DIRECT_ACCESS=false
```

## ⚠️ Observações Importantes

### Dados da Empresa

**❌ NÃO devem estar no .env**

Os seguintes dados **DEVEM ser preenchidos no formulário "Dados da Empresa"** (frontend) e são salvos no banco de dados:

- Tipo de Inscrição (CPF/CNPJ)
- Número de Inscrição (CPF/CNPJ sem formatação)
- Nome da Empresa (máximo 30 caracteres)
- Agência, Dígito da Agência
- Conta Corrente, Dígito da Conta
- Carteira
- Código da Cooperativa (Sicoob)
- Código do Cliente/Beneficiário (Sicoob)
- Modalidade (Sicoob)

Se os dados da empresa não estiverem no banco, o sistema retornará erro ao gerar remessas CNAB.

### Dados do Sicoob

**✅ Podem estar no .env como fallback**

Os dados do Sicoob podem ser configurados de duas formas:

1. **No formulário "Dados da Empresa"** (recomendado) - salvos no banco de dados
2. **No arquivo .env** - usado como fallback se não estiverem no banco

**Prioridade de uso:**
1. Banco de Dados (se preenchido no formulário)
2. Arquivo .env (fallback)
3. Valores padrão (hardcoded)

**Campos disponíveis:**
- `SICOOB_CARTEIRA` - Carteira (1 dígito)
- `SICOOB_COOPERATIVA` - Código da Cooperativa (4 dígitos)
- `SICOOB_CODIGO_CLIENTE` - Código do Cliente/Beneficiário (10 dígitos)
- `SICOOB_MODALIDADE` - Modalidade (2 dígitos)

### Segurança

- ✅ O arquivo `.env` está no `.gitignore` e **nunca deve ser commitado**
- ✅ Use este arquivo como template para criar seu próprio `.env`
- ✅ Mantenha dados sensíveis apenas no banco de dados
- ✅ Em produção, configure as variáveis de ambiente diretamente no servidor

## 🔍 Verificação

Após configurar o `.env`, você pode verificar se está correto:

1. **Inicie o backend**: `npm run start:dev` (na pasta `backend/`)
2. **Verifique os logs**: O sistema deve iniciar sem erros
3. **Acesse o frontend**: Configure os dados da empresa no formulário
4. **Teste a geração de remessa**: Os dados devem ser usados corretamente

## 📚 Documentação Relacionada

- `ESPECIFICACOES_SICOOB_IMPLEMENTADAS.md` - Especificações técnicas do CNAB Sicoob
- `VERIFICACAO_ESPECIFICACOES.md` - Verificação de conformidade
- `DOCUMENTACAO.md` - Documentação geral do projeto
