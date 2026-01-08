# Scripts de Desenvolvimento

Este diretório contém scripts auxiliares para facilitar o desenvolvimento do ERP Anduril.

## Scripts Disponíveis

### `dev-test.ps1` (Windows PowerShell)
Script para executar apenas o backend e frontend para testes (sem Electron).

**Uso:**
```powershell
.\scripts\dev-test.ps1
```

Ou simplesmente:
```powershell
npm run dev:test
```

### `dev-test.sh` (Linux/Mac)
Script para executar apenas o backend e frontend para testes (sem Electron).

**Uso:**
```bash
chmod +x scripts/dev-test.sh
./scripts/dev-test.sh
```

Ou simplesmente:
```bash
npm run dev:test
```

## Scripts NPM Disponíveis

### Desenvolvimento Completo (com Electron)
```bash
npm run dev              # Backend + Frontend + Electron (aguarda servidores)
npm run dev:quick        # Backend + Frontend + Electron (não aguarda)
```

### Desenvolvimento para Testes (apenas Web)
```bash
npm run dev:test         # Backend + Frontend (sem Electron)
```

### Desenvolvimento Individual
```bash
npm run dev:backend      # Apenas Backend
npm run dev:frontend     # Apenas Frontend
npm run dev:electron     # Apenas Electron
```

## URLs dos Serviços

Quando os servidores estiverem rodando:

- **Backend**: http://localhost:3000
- **Frontend**: http://localhost:5173
- **API Docs**: http://localhost:3000 (se configurado)

## Requisitos

- Node.js >= 18.0.0
- npm >= 9.0.0
- Dependências instaladas (`npm run install:all`)

## Notas

- Os scripts verificam automaticamente se as dependências estão instaladas
- Use `Ctrl+C` para parar os servidores
- Os logs são coloridos para facilitar a identificação (azul = backend, verde = frontend)

