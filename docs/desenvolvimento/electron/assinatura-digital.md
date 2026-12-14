# Resolvendo "Programa Desconhecido" no Windows

Quando o Windows mostra sua aplicação como "programa desconhecido" ou "aplicativo não verificado", isso acontece porque o aplicativo **não está assinado digitalmente**.

## 🔴 Problema

O Windows Defender/SmartScreen bloqueia ou avisa sobre aplicativos não assinados por segurança. Isso é normal para aplicativos desenvolvidos sem certificado de assinatura.

## ✅ Soluções

### Opção 1: Assinatura Digital Profissional (Recomendada para Produção)

Esta é a solução definitiva e profissional, mas requer investimento:

#### 1.1. Obter Certificado de Assinatura de Código

**Opções de certificados:**

- **Certificado EV (Extended Validation)** - Mais caro (~$200-400/ano), mas evita alertas
  - Comprar de autoridades certificadoras: DigiCert, Sectigo, GlobalSign, etc.
  - Requer token USB físico ou hardware especial
  
- **Certificado OV (Organization Validation)** - Mais barato (~$100-200/ano)
  - Ainda pode mostrar alguns alertas inicialmente
  - Ganha reputação com o tempo

- **Certificado de Desenvolvedor** - Mais barato ainda, mas com limitações
  - Alguns serviços oferecem certificados mais baratos para desenvolvedores individuais

#### 1.2. Configurar Assinatura no Electron Builder

Após obter o certificado (arquivo `.pfx`), configure no `package.json`:

```json
{
  "build": {
    "win": {
      "certificateFile": "path/to/seu-certificado.pfx",
      "certificatePassword": "senha-do-certificado",
      "signAndEditExecutable": true,
      "signDlls": true
    }
  }
}
```

**OU** use variáveis de ambiente (mais seguro):

```json
{
  "build": {
    "win": {
      "certificateFile": "${env.CERTIFICATE_FILE}",
      "certificatePassword": "${env.CERTIFICATE_PASSWORD}",
      "signAndEditExecutable": true,
      "signDlls": true
    }
  }
}
```

E defina as variáveis antes de buildar:

```bash
# Windows PowerShell
$env:CERTIFICATE_FILE="C:\caminho\certificado.pfx"
$env:CERTIFICATE_PASSWORD="sua-senha"
npm run package:win

# Windows CMD
set CERTIFICATE_FILE=C:\caminho\certificado.pfx
set CERTIFICATE_PASSWORD=sua-senha
npm run package:win

# Linux/Mac
export CERTIFICATE_FILE="/caminho/certificado.pfx"
export CERTIFICATE_PASSWORD="sua-senha"
npm run package:win
```

#### 1.3. Assinatura com Azure Trusted Signing (Alternativa Moderna)

Para organizações, o Azure oferece assinatura em nuvem sem necessidade de token físico:

- Configure no Azure Portal
- Use as credenciais no electron-builder
- Mais conveniente para CI/CD

### Opção 2: Solução Temporária (Para Testes/Distribuição Interna)

Se você não pode comprar um certificado agora, há algumas alternativas:

#### 2.1. Instruir Usuários a Ignorar o Aviso

Quando o Windows mostrar o aviso:

1. Clique em **"Mais informações"**
2. Clique em **"Executar mesmo assim"**

O Windows lembrará da escolha para futuras execuções.

#### 2.2. Adicionar ao Windows Defender (Exclusão)

Usuários podem adicionar o aplicativo às exceções do Windows Defender:

1. Abrir **Windows Security** (Segurança do Windows)
2. Ir em **Vírus e proteção contra ameaças**
3. Em **Configurações de proteção contra vírus e ameaças**, clicar em **Gerenciar configurações**
4. Rolar até **Exclusões** e adicionar a pasta do aplicativo

#### 2.3. Distribuir via ZIP ao invés de Instalador

Alguns usuários preferem executáveis portáteis. Você pode distribuir o aplicativo como ZIP:

```json
{
  "build": {
    "win": {
      "target": ["portable"]
    }
  }
}
```

Isso gera um `.exe` portátil que não precisa de instalação.

### Opção 3: Melhorar Reputação do Aplicativo (Longo Prazo)

Mesmo sem certificado, você pode melhorar a reputação:

1. **Distribuir consistentemente** - Quanto mais usuários baixarem e executarem, melhor a reputação
2. **Manter o mesmo nome/versão** - Não mudar constantemente ajuda
3. **Adicionar informações de versão** - Já configurado no projeto
4. **Usar HTTPS para downloads** - Se distribuir via site próprio

## 📋 Configuração Atual do Projeto

O projeto já está configurado com:

- ✅ Informações de versão no instalador
- ✅ Ícone personalizado
- ✅ Nome do produto e publisher configurados
- ✅ Nível de execução apropriado (`asInvoker`)

## 🚀 Próximos Passos Recomendados

1. **Para uso interno/testes:** Use a Opção 2 (instruir usuários)
2. **Para distribuição pública:** Invista em certificado (Opção 1)
3. **Para longo prazo:** Considere certificado EV para melhor experiência

## 📚 Recursos Adicionais

- [Documentação Electron - Code Signing](https://www.electronjs.org/docs/latest/tutorial/code-signing)
- [Electron Builder - Code Signing Windows](https://www.electron.build/code-signing-win.html)
- [Windows Code Signing Guide](https://docs.microsoft.com/en-us/windows/win32/seccrypto/cryptography-tools)

## ⚠️ Importante

- **Nunca compartilhe sua senha do certificado**
- **Mantenha backups seguros do certificado**
- **Certificados têm validade** - Renove antes de expirar
- **Teste a assinatura** antes de distribuir amplamente
