# Guia de Build e Distribuição - ERP Anduril

Este documento descreve como gerar o instalador do aplicativo ERP Anduril usando Electron Builder.

## Pré-requisitos

1. **Node.js** >= 18.0.0
2. **npm** >= 9.0.0
3. Todas as dependências instaladas (`npm run install:all`)

## Configuração do Electron Builder

A configuração do Electron Builder está no arquivo `electron/package.json`, na seção `build`.

### Configurações Principais

- **appId**: `com.erp.anduril`
- **productName**: `ERP Anduril`
- **Diretório de saída**: `electron/release/`
- **Recursos de build**: `electron/build/`

### Arquivos Incluídos

O builder inclui automaticamente:
- `electron/dist/**/*` (código compilado do Electron)
- `backend/dist/**/*` (código compilado do backend) - **Copiado para extraResources** para permitir execução
- `frontend/dist/**/*` (código compilado do frontend) - **Copiado para dentro do .asar** em `frontend/dist/`
- Arquivos `.map` são excluídos para reduzir o tamanho

**Importante**: 
- O backend é copiado para `extraResources` (fora do `.asar`) porque arquivos executáveis Node.js não podem ser executados de dentro do arquivo `.asar` compactado. O backend fica em `resources/backend/dist/` no aplicativo instalado.
- O frontend é copiado para dentro do `.asar` em `frontend/dist/` porque é apenas HTML/JS estático e pode ser carregado de dentro do `.asar`.

### Configuração do Instalador Windows (NSIS)

- **Tipo**: Instalador NSIS (não one-click)
- **Permite escolher diretório**: Sim
- **Cria atalho na área de trabalho**: Sim
- **Cria atalho no menu Iniciar**: Sim
- **Arquiteturas suportadas**: x64 e ia32 (32-bit)

## Processo de Build

### 1. Build Completo (Desenvolvimento)

```bash
npm run build
```

Isso compila:
- Backend (NestJS)
- Frontend (React + Vite)
- Electron (TypeScript)

### 2. Build para Produção

```bash
npm run build:prod
```

Isso compila tudo com `NODE_ENV=production`.

### 3. Gerar Instalador

#### Windows

```bash
npm run package:win
```

Isso irá:
1. Executar `build:prod` automaticamente
2. Gerar o instalador NSIS em `electron/release/`
3. Criar arquivos:
   - `ERP Anduril-0.1.0-x64.exe` (64-bit)
   - `ERP Anduril-0.1.0-ia32.exe` (32-bit)

#### Mac

```bash
npm run package:mac
```

#### Linux

```bash
npm run package:linux
```

#### Todas as plataformas

```bash
npm run package
```

## Estrutura de Diretórios

```
electron/
├── build/              # Recursos de build (ícones, etc.)
│   ├── icon.ico        # Ícone do aplicativo (criar manualmente)
│   └── README.md       # Instruções para criar o ícone
├── dist/               # Código compilado do Electron
├── release/            # Instaladores gerados (não versionado)
└── package.json         # Configuração do Electron Builder
```

## Criar Ícone do Aplicativo

1. Crie uma imagem PNG (recomendado: 256x256 ou 512x512 pixels)
2. Converta para ICO usando:
   - https://convertio.co/png-ico/
   - https://www.icoconverter.com/
3. Salve como `electron/build/icon.ico`

**Nota**: Se o ícone não existir, o builder ainda funcionará, mas o instalador não terá um ícone personalizado.

## Limpeza

Para limpar todos os arquivos de build:

```bash
npm run clean
```

Isso remove:
- `backend/dist/`
- `frontend/dist/`
- `electron/dist/`
- `backend/coverage/`

## Troubleshooting

### Erro: "Cannot find module"

Certifique-se de que todos os builds foram executados:
```bash
npm run build:prod
```

### Erro: "Icon not found"

O builder funcionará sem o ícone, mas você pode criar um seguindo as instruções acima.

### Tamanho do instalador muito grande

O builder já está configurado para:
- Excluir arquivos `.map` (source maps)
- Usar compressão máxima
- Remover scripts do package.json

### Erro: "Cannot create symbolic link : O cliente não tem o privilégio necessário"

Este erro ocorre quando o Windows tenta extrair arquivos do winCodeSign que contêm symbolic links do macOS.

**Solução 1: Desabilitar assinatura de código (desenvolvimento)**

A configuração já está ajustada para desabilitar a assinatura de código em desenvolvimento. Se o erro persistir:

1. Limpe o cache do electron-builder:
   ```bash
   npm run clean:cache
   ```

2. Tente novamente:
   ```bash
   npm run package:win
   ```

**Solução 2: Executar como Administrador (não recomendado)**

Se você realmente precisar da assinatura de código:
1. Abra o PowerShell como Administrador
2. Execute: `npm run package:win`

**Nota**: Para produção, você precisará de um certificado de código assinado válido. A assinatura está desabilitada por padrão para facilitar o desenvolvimento.

### Limpar Cache do Electron Builder

Se encontrar problemas com cache corrompido:

```bash
npm run clean:cache
```

Ou manualmente:
- **Windows**: Delete `%LOCALAPPDATA%\electron-builder\Cache`
- **Linux/Mac**: Delete `~/.cache/electron-builder`

## Debug e Troubleshooting

Se o aplicativo não abrir após a instalação, consulte o arquivo `DEBUG.md` para instruções detalhadas sobre como diagnosticar problemas.

### Localização dos Logs

- **Produção**: `%USERPROFILE%\AppData\Roaming\erp-anduril\logs\electron-YYYY-MM-DD.log`
- **Desenvolvimento**: `electron-logs/electron-YYYY-MM-DD.log`

Os logs são criados automaticamente e contêm informações detalhadas sobre:
- Inicialização do backend
- Carregamento do frontend
- Erros e exceções
- Caminhos de arquivos testados

## Próximos Passos

Após gerar o instalador:
1. Teste a instalação em uma máquina limpa
2. Verifique se o banco de dados é criado corretamente
3. Teste todas as funcionalidades principais
4. Consulte os logs se houver problemas (veja `DEBUG.md`)
5. Considere assinar o instalador com um certificado digital (opcional)

