# Incluir Node.js no Build do Electron

Este documento explica como incluir o Node.js no build do aplicativo Electron, permitindo que o aplicativo funcione em computadores sem Node.js instalado.

## Por que isso é necessário?

O backend do aplicativo precisa do Node.js para executar. Se o computador do usuário não tiver Node.js instalado, o aplicativo não funcionará. Incluindo o Node.js no build, o aplicativo se torna completamente independente.

## Como funciona?

1. O script `prepare-node.js` baixa o Node.js portable (standalone) da versão especificada
2. O Node.js é incluído nos `extraResources` do build
3. O código do Electron detecta automaticamente se deve usar o Node.js incluído ou o do sistema

## Como usar

### Preparar o Node.js para o build

Antes de gerar o instalador, execute:

```bash
cd electron
npm run prepare:node
```

Este comando:
- Baixa o Node.js portable para a plataforma atual (Windows/Linux/Mac)
- Extrai e prepara o Node.js em `electron/build/node/`
- O Node.js será incluído automaticamente no build

### Gerar o instalador com Node.js incluído

Use os comandos normais de build - eles agora incluem a preparação do Node.js:

```bash
# Windows
npm run package:win

# Mac
npm run package:mac

# Linux
npm run package:linux

# Todas as plataformas
npm run package
```

Ou prepare tudo manualmente:

```bash
npm run prepare:all  # Prepara Node.js + dependências do backend
npm run package:win  # Gera o instalador
```

## Versão do Node.js

A versão do Node.js está definida no arquivo `prepare-node.js`:

```javascript
const NODE_VERSION = '20.11.0'; // Ajuste conforme necessário
```

**Importante:** Use a mesma versão do Node.js que você usa para desenvolvimento, ou uma versão compatível.

## Estrutura de arquivos

Após preparar o Node.js, a estrutura será:

```
electron/
  build/
    node/           # Node.js portable (adicionado pelo prepare-node.js)
      node.exe      # Windows
      node          # Linux/Mac
      (outros arquivos do Node.js)
    icon.ico
```

## Como o código detecta o Node.js

O código em `main.ts` tem uma função `getNodeExecutablePath()` que:

1. **Em desenvolvimento:** Sempre usa o Node.js do sistema (`node`)
2. **Em produção:** 
   - Primeiro tenta usar o Node.js incluído em `process.resourcesPath/node/`
   - Se não encontrar, tenta usar o Node.js do sistema
   - Se não encontrar nenhum, mostra um erro

## Tamanho do instalador

Incluir o Node.js aumenta o tamanho do instalador em aproximadamente:
- **Windows:** ~40-50 MB
- **Linux:** ~30-40 MB  
- **Mac:** ~30-40 MB

## Solução de problemas

### Node.js não é encontrado em produção

1. Verifique se o Node.js foi preparado corretamente:
   ```bash
   ls electron/build/node/
   ```

2. Verifique se o `extraResources` no `package.json` inclui o Node.js:
   ```json
   {
     "from": "build/node",
     "to": "node",
     "filter": ["**/*"]
   }
   ```

3. Verifique os logs do Electron para ver qual caminho está sendo testado

### Erro ao baixar o Node.js

- Verifique sua conexão com a internet
- Verifique se a versão do Node.js especificada existe
- Tente baixar manualmente e colocar em `electron/build/node/`

### Node.js não funciona em outra arquitetura

O script baixa o Node.js para a arquitetura da máquina onde está sendo executado. Para gerar builds para outras arquiteturas:

1. Execute o `prepare-node.js` em uma máquina com a arquitetura alvo, OU
2. Baixe manualmente o Node.js para a arquitetura desejada e coloque em `electron/build/node/`

## Alternativa: Não incluir Node.js

Se você preferir que os usuários instalem o Node.js manualmente:

1. Remova o Node.js dos `extraResources` no `package.json`
2. Não execute `prepare:node`
3. O código tentará usar o Node.js do sistema
4. Adicione uma verificação no início do aplicativo para avisar se o Node.js não estiver instalado
