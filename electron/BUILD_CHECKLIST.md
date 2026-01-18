# Checklist de Build - ERP Anduril

Antes de fazer o build do instalador, siga este checklist para evitar problemas em produção.

## Pré-Build (Antes de npm run package)

- [ ] **Node.js**: Preparar Node.js incluído
  ```bash
  cd electron
  npm run prepare:node
  ```
  - Verificar se `electron/build/node/node.exe` existe (Windows) ou `electron/build/node/bin/node` (Linux/Mac)
  - Tamanho deve ser > 50MB

- [ ] **Backend Dependencies**: Preparar dependências do backend
  ```bash
  npm run prepare:backend-deps
  ```
  - Verificar se `backend/node_modules/` contém pacotes
  - Verificar se `backend/node_modules/better-sqlite3/` existe

- [ ] **Native Modules**: Recompilar módulos nativos
  ```bash
  npm run rebuild:native
  ```
  - Verificar se `backend/node_modules/better-sqlite3/build/Release/better_sqlite3.node` existe

- [ ] **Backend Build**: Compilar backend
  ```bash
  cd ../backend
  npm run build
  ```
  - Verificar se `backend/dist/main.js` existe
  - Verificar se `backend/dist/` contém todos os arquivos compilados

- [ ] **Frontend Build**: Compilar frontend
  ```bash
  cd ../frontend
  npm run build
  ```
  - Verificar se `frontend/dist/` contém HTML/CSS/JS

## Validação Antes do Build

```bash
cd electron

# Executar script de validação
node diagnose-production.js
```

Verificar que todos os itens mostram ✓:
- ✓ Node.js executável encontrado
- ✓ Backend dist encontrado
- ✓ Backend node_modules encontrado
- ✓ Node.js valida e pode ser executado

## Build

```bash
npm run package:win    # Windows
npm run package:mac    # macOS
npm run package:linux  # Linux
```

## Pós-Build (Validação do Instalador)

- [ ] O arquivo `.exe` foi criado em `electron/release/`
- [ ] O tamanho do `.exe` é >= 300MB (contém Node.js e dependências)
- [ ] Abrir com 7-Zip ou similar e inspecionar:
  - [ ] `resources/node/node.exe` existe (Windows)
  - [ ] `resources/backend/dist/main.js` existe
  - [ ] `resources/backend/node_modules/` tem conteúdo

## Antes de Distribuir

- [ ] Testar em uma máquina de teste limpa (sem Node.js instalado)
- [ ] Instalar o aplicativo
- [ ] Verificar se:
  - [ ] Aplicação abre sem erros
  - [ ] Backend conecta (não mostra aviso de conexão)
  - [ ] Pode fazer login
  - [ ] Pode navegar pela aplicação

## Referência Rápida

### Preparar TUDO em uma linha

```bash
cd electron
npm run prepare:all && npm run build:prod && npm run package:win
```

### Limpar cache de build (se der problema)

```bash
npm run clean:cache
```

### Verificar estrutura de diretórios

```bash
# Windows
dir electron\build\node\node.exe
dir backend\dist\main.js
dir backend\node_modules\better-sqlite3

# Linux/Mac
ls -lh electron/build/node/bin/node
ls -lh backend/dist/main.js
ls -lh backend/node_modules/better-sqlite3
```

## Troubleshooting

### Erro: "Node.js não encontrado"

1. Verificar se `npm run prepare:node` foi executado
2. Verificar se `electron/build/node/` não está vazio
3. Executar novamente:
   ```bash
   npm run clean:cache
   npm run prepare:node
   npm run package:win
   ```

### Erro: "Backend não encontrado"

1. Verificar se `backend/dist/main.js` existe
2. Recompilar: `cd backend && npm run build`
3. Verificar se está incluído em `electron/package.json` na seção `extraResources`

### Erro: "Módulo não encontrado (better-sqlite3, etc)"

1. Verificar se `npm run prepare:backend-deps` foi executado
2. Recompilar: `npm run rebuild:native`
3. Verificar `backend/node_modules/`

### Erro: "Arquivo muito pequeno ou corrompido"

1. Verificar se Node.js foi extraído completamente
2. Eliminar pasta `electron/build/` e começar novamente:
   ```bash
   rm -r electron/build
   npm run prepare:node
   ```

## Logs e Diagnósticos

Se o aplicativo falhar em produção:

1. Executar script de diagnóstico na máquina do usuário:
   ```bash
   cd "C:\Program Files\ERP Anduril"
   node diagnose-production.js
   ```

2. Verificar logs em:
   - Windows: `C:\Users\{username}\AppData\Roaming\erp-anduril-electron\logs\`
   - Linux: `~/.config/erp-anduril-electron/logs/`
   - macOS: `~/Library/Logs/erp-anduril-electron/`

3. Procurar por "❌" nos logs para identificar o problema real
