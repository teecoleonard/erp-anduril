# Instruções de Teste - LoadingScreen Fix

## 🧪 Como Testar a Correção

### Teste 1: Build Completo
```bash
# Terminal 1: Backend
cd backend
npm run build

# Terminal 2: Frontend (watch mode)
cd frontend
npm run dev

# Terminal 3: Electron
cd electron
npm run dev
```

**O que observar:**
- ✅ Tela de loading aparece quando Electron inicia
- ✅ Progresso começa em 0% e avança lentamente
- ✅ Logs aparecem mostrando etapas de inicialização
- ✅ Quando backend está pronto, progresso salta para 100%
- ✅ App carrega após loading terminar

### Teste 2: Verificar Simulação em Modo Web (sem Electron)
```bash
cd frontend
npm run dev
```

Abra `http://localhost:5173` no navegador

**O que observar:**
- ✅ LoadingScreen aparece e mostra animação de progresso
- ✅ Progresso segue sequência: 10%, 25%, 40%, 60%, 80%, 100%
- ✅ Logs aparecem: "Inicializando...", "Carregando módulos...", etc
- ✅ Após ~4s, mostra "Aplicativo pronto!" e desaparece
- ✅ App React inicia

### Teste 3: Verificar IPC Communication
Abra DevTools quando o app estiver em execução:

```javascript
// No console do DevTools
window.electronAPI.backend.getStatus()  // Deve chamar listener IPC

// Que chamará este listener em main.ts
// Que responderá com status atual via IPC
```

**O que observar:**
- ✅ Não há erros no console
- ✅ Status é retornado corretamente
- ✅ LoadingScreen reflete o status recebido

### Teste 4: Verificar Logs Detalhados
Abra arquivo de log:
```bash
# No Windows
# Logs estão em: $APPDATA/ERP Anduril/logs/

# No arquivo de log, procure por:
# [IPC] Requisição de status do backend recebida
# [IPC] Registrando handlers...
# [Backend] Backend pronto!
```

**O que observar:**
- ✅ Sequência de eventos de status
- ✅ Nenhum erro de IPC ou comunicação
- ✅ Timestamps mostram progressão

### Teste 5: Timeout de Alerta (Avançado)
Simule atraso do backend:

1. Edite `electron/modules/backend-manager.ts`
2. Aumente o delay antes de resolver:
```typescript
// Adicione delay proposital
setTimeout(() => {
  resolve(); // Backend "ready"
}, 10000); // 10 segundos
```

3. Execute o app

**O que observar:**
- ✅ Após 5s, log mostra "Aguardando resposta do backend..."
- ✅ Progresso continua avançando até 85%
- ✅ Quando backend responde, salta para 100%
- ✅ App carrega normalmente

---

## 📋 Checklist de Validação

### Build & Compilation
- [ ] `npm run build` passa sem erros
- [ ] `npm run lint:check` = 0 errors
- [ ] Frontend compila: `dist/index-*.js` gerado
- [ ] Electron compila: `dist/` criado
- [ ] Backend compila: `dist/main.js` gerado

### Funcionamento
- [ ] LoadingScreen aparece ao iniciar
- [ ] Progresso avança (não fica em 0%)
- [ ] Logs aparecem com timestamps
- [ ] Status "Backend conectado" aparece
- [ ] App carrega após loading completar
- [ ] DevTools não mostra erros

### IPC Communication
- [ ] `ipcMain.on('backend:getStatus')` listener registrado
- [ ] `window.electronAPI.backend.getStatus()` funciona
- [ ] `window.electronAPI.backend.onStatus(cb)` funciona
- [ ] Status atualiza em tempo real

### UX
- [ ] Experiência é fluida (sem travamentos)
- [ ] Feedback visual é claro
- [ ] Mensagens de erro são legíveis
- [ ] Nenhum delay de mais de 30s

---

## 🔍 Troubleshooting

### Problema: Tela fica em branco
**Solução:**
```bash
# Limpe caches
rm -rf frontend/dist electron/dist
npm run build
npm run dev
```

### Problema: LoadingScreen não aparece
**Verificar:**
1. `window.electronAPI` existe? (DevTools)
2. `window.electronAPI.backend` existe?
3. Preload carregou? (DevTools)

**Solução:**
```bash
cd electron
npm run dev
# Verifique logs: [IPC] Registrando handlers...
```

### Problema: IPC não comunica
**Verificar logs:**
```
[IPC] Requisição de status do backend recebida ✓
[IPC] Handlers registrados com sucesso ✓
```

**Se não aparecer:**
1. Cheque se `ipc-handlers.ts` register() foi chamado
2. Cheque se nomes de eventos coincidem
3. Verifique preload.ts está carregado

### Problema: Backend não inicia
**Normal em desenvolvimento.** O app funcionará sem backend.

**Se quiser forçar backend:**
```bash
cd backend
npm run dev
# Em outro terminal:
cd electron
npm run dev
```

---

## 📊 Métricas para Validar

### Tempo de Inicialização
- **Esperado**: 5-15 segundos (depende do PC)
- **Teste**: Abra app e conte até LoadingScreen desaparecer

### Qualidade de Logs
- **Esperado**: 5-8 linhas de log durante inicialização
- **Teste**: Verifique LoadingScreen.logs durante loading

### Responsividade
- **Esperado**: UI não congela durante loading
- **Teste**: Clique na janela, deve responder

---

## ✅ Validação Completa

Se todos os testes passarem ✅, a correção está pronta para produção:

```
✅ Build: SUCCESS
✅ Linting: 0 errors
✅ IPC: Funcional
✅ LoadingScreen: Mostra progresso
✅ UX: Fluida e responsiva
✅ Logs: Detalhados
✅ Sem erros no console

🎉 PRONTO PARA PRODUÇÃO
```

---

**Última atualização:** 2026-01-19
**Versão:** 0.1.0
