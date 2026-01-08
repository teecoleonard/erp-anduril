# 🔍 Guia de Debug - ERP Anduril Electron

Este documento explica como diagnosticar problemas quando o aplicativo não abre ou apresenta erros.

## 📁 Localização dos Logs

Os logs são salvos automaticamente em:

- **Desenvolvimento**: `electron-logs/electron-YYYY-MM-DD.log`
- **Produção**: `%USERPROFILE%\AppData\Roaming\erp-anduril-electron\logs\electron-YYYY-MM-DD.log`

**Nota**: O diretório é baseado no `name` do package.json (`erp-anduril-electron`).

## 🔍 Como Ver os Logs

### Opção 1: Abrir Pasta de Logs pelo Aplicativo

Quando ocorrer um erro, uma janela de diálogo será exibida. Clique em **"Abrir Pasta de Logs"** para acessar diretamente os arquivos de log.

### Opção 2: Acessar Manualmente

1. Pressione `Win + R`
2. Digite: `%USERPROFILE%\AppData\Roaming\erp-anduril-electron\logs`
3. Pressione Enter
4. Abra o arquivo mais recente (data de hoje)

### Opção 3: Via PowerShell

```powershell
# Abrir pasta de logs
explorer "$env:USERPROFILE\AppData\Roaming\erp-anduril-electron\logs"

# Ver último log
Get-Content "$env:USERPROFILE\AppData\Roaming\erp-anduril-electron\logs\electron-$(Get-Date -Format 'yyyy-MM-dd').log" -Tail 50
```

## 📋 O que Procurar nos Logs

### 1. Erro ao Encontrar Backend

```
[ERROR] Backend não encontrado. Caminhos testados:
...
```

**Solução**: Verifique se o build foi executado corretamente. Os arquivos do backend devem estar em `backend/dist/`.

### 2. Erro ao Encontrar Frontend

```
[ERROR] Frontend não encontrado. Caminhos testados:
...
```

**Solução**: Verifique se o build do frontend foi executado. Os arquivos devem estar em `frontend/dist/`.

### 3. Backend Falha ao Iniciar

```
[ERROR] Backend encerrado com código X
[ERROR] Backend stderr: ...
```

**Solução**: 
- Verifique os logs do backend (se disponíveis)
- Verifique se a porta 3000 está disponível
- Verifique se há erros no código do backend

### 4. Erro ao Carregar Frontend

```
[ERROR] Erro ao carregar: X - Descrição
```

**Solução**:
- Verifique se o arquivo `index.html` existe no caminho correto
- Verifique se os assets (CSS, JS) estão sendo carregados corretamente
- Verifique o console do navegador (F12) se disponível

## 🛠️ Problemas Comuns

### Aplicativo Não Abre

1. **Verifique os logs** seguindo as instruções acima
2. **Procure por erros** com `[ERROR]` nos logs
3. **Verifique se o backend está iniciando** - procure por "Backend iniciado com sucesso"
4. **Verifique se o frontend está sendo carregado** - procure por "Frontend encontrado em"

### Backend Não Inicia

Possíveis causas:
- Porta 3000 já está em uso
- Banco de dados não pode ser criado (permissões)
- Erro no código do backend

**Solução**:
1. Verifique os logs do backend (stderr)
2. Tente executar o backend manualmente:
   ```bash
   cd backend
   node dist/main.js
   ```

### Frontend Não Carrega

Possíveis causas:
- Arquivos não foram incluídos no build
- Caminho incorreto dos arquivos
- Erro no HTML/JS do frontend

**Solução**:
1. Verifique se `frontend/dist/index.html` existe
2. Verifique se todos os assets foram gerados
3. Tente abrir o `index.html` diretamente no navegador

### Janela Aparece Mas Fica Branca

1. Abra o DevTools (se disponível): `Ctrl + Shift + I`
2. Verifique o console para erros JavaScript
3. Verifique a aba Network para ver se os arquivos estão sendo carregados

## 🔧 Modo de Debug

Para executar o aplicativo com mais informações:

### Desenvolvimento

```bash
cd electron
npm run dev
```

Isso mostrará todos os logs no terminal.

### Produção (com logs)

O aplicativo sempre gera logs, mesmo em produção. Basta verificar a pasta de logs.

## 📝 Estrutura dos Logs

Cada linha de log contém:
```
[YYYY-MM-DDTHH:mm:ss.sssZ] [LEVEL] Mensagem
```

Níveis:
- `INFO`: Informações normais
- `WARN`: Avisos (não críticos)
- `ERROR`: Erros que precisam atenção

## 🆘 Quando Pedir Ajuda

Ao reportar um problema, inclua:

1. **Arquivo de log completo** (último arquivo da pasta de logs)
2. **Descrição do problema** (o que acontece vs. o que deveria acontecer)
3. **Passos para reproduzir** (o que você fez antes do erro)
4. **Sistema operacional** e versão
5. **Versão do aplicativo** (se disponível)

## 📞 Informações Úteis

- **Pasta de logs**: `%USERPROFILE%\AppData\Roaming\erp-anduril-electron\logs`
- **Pasta do banco de dados**: `%USERPROFILE%\AppData\Roaming\erp-anduril\database.sqlite` (backend)
- **Pasta de backups**: `%USERPROFILE%\AppData\Roaming\erp-anduril\backups` (backend)
- **Pasta de dados do Electron**: `%USERPROFILE%\AppData\Roaming\erp-anduril-electron\` (cache, preferências, etc.)

