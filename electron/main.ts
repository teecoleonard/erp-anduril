import { app, BrowserWindow } from 'electron';
import * as path from 'path';
import { spawn, ChildProcess } from 'child_process';
import * as fs from 'fs';
import * as http from 'http';

let mainWindow: BrowserWindow | null = null;
let backendProcess: ChildProcess | null = null;

const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged;
const BACKEND_PORT = 3000;
const FRONTEND_PORT = 5173;

/**
 * Inicia o processo do backend NestJS
 */
function startBackend(): Promise<void> {
  return new Promise((resolve, reject) => {
    let timeoutId: NodeJS.Timeout | null = null;
    let hasResolvedOrRejected = false;

    const cleanup = () => {
      if (timeoutId) {
        clearTimeout(timeoutId);
        timeoutId = null;
      }
    };

    const safeReject = (error: Error) => {
      if (!hasResolvedOrRejected) {
        hasResolvedOrRejected = true;
        cleanup();
        reject(error);
      }
    };

    const safeResolve = () => {
      if (!hasResolvedOrRejected) {
        hasResolvedOrRejected = true;
        cleanup();
        resolve();
      }
    };

    if (isDev) {
      // Em desenvolvimento, verifica se o backend está rodando ou tenta iniciá-lo
      const backendPath = path.join(__dirname, '../backend');
      const backendMainPath = path.join(backendPath, 'dist/main.js');
      
      // Verifica se o backend já está compilado
      if (!fs.existsSync(backendMainPath)) {
        console.warn('⚠️ Backend não compilado. Verificando se está rodando separadamente...');
        
        // Tenta verificar se o backend está rodando na porta 3000
        // Usa qualquer endpoint para verificar se o servidor está respondendo
        const checkBackendRunning = (): Promise<boolean> => {
          return new Promise((resolve) => {
            const req = http.get(`http://localhost:${BACKEND_PORT}/clientes`, { timeout: 2000 }, (res) => {
              // Qualquer resposta HTTP indica que o servidor está rodando
              // (mesmo 404 ou 500 significa que o servidor está ativo)
              resolve(res.statusCode !== undefined);
            });
            
            req.on('error', () => {
              resolve(false);
            });
            
            req.on('timeout', () => {
              req.destroy();
              resolve(false);
            });
          });
        };
        
        // Verifica se o backend está rodando
        checkBackendRunning().then((isRunning) => {
          if (isRunning) {
            console.log('✅ Backend detectado rodando separadamente');
            safeResolve();
          } else {
            console.error('❌ Backend não encontrado e não está rodando');
            safeReject(new Error(
              'Backend não compilado e não está rodando separadamente.\n' +
              'Execute: cd backend && npm run build && npm run start:dev\n' +
              'Ou inicie o backend manualmente na porta 3000.'
            ));
          }
        });
        
        return;
      }

      backendProcess = spawn('node', [backendMainPath], {
        cwd: backendPath,
        stdio: 'inherit',
        env: { ...process.env, PORT: String(BACKEND_PORT) },
      });

      backendProcess.on('error', (error: Error) => {
        console.error(`❌ Erro ao iniciar backend: ${error.message}`);
        safeReject(error);
      });

      backendProcess.on('exit', (code) => {
        // Limpa o timeout quando o backend sai
        cleanup();
        
        // Se o backend sair antes do timeout, isso indica falha na inicialização
        // Mesmo código 0 é problemático se ocorrer durante a inicialização
        if (!hasResolvedOrRejected) {
          if (code !== 0 && code !== null) {
            console.error(`❌ Backend encerrado com código ${code}`);
            safeReject(new Error(`Backend falhou ao iniciar com código de saída ${code}`));
          } else {
            console.error(`❌ Backend encerrado inesperadamente durante a inicialização (código ${code})`);
            safeReject(new Error('Backend encerrou antes de completar a inicialização'));
          }
        }
      });

      // Aguarda um pouco para o backend iniciar
      timeoutId = setTimeout(() => {
        // Verifica se o processo ainda está rodando antes de resolver
        if (backendProcess && !backendProcess.killed && backendProcess.exitCode === null) {
          // Verifica se o processo realmente está rodando
          try {
            // Se chegou aqui sem erro de exit, assume que está rodando
            console.log('✅ Backend iniciado');
            safeResolve();
          } catch (error) {
            safeReject(error as Error);
          }
        } else {
          safeReject(new Error('Backend não está rodando após o timeout'));
        }
      }, 2000);
    } else {
      // Em produção, sempre inicia o backend
      const backendMainPath = path.join(__dirname, '../backend/dist/main.js');
      
      if (!fs.existsSync(backendMainPath)) {
        reject(new Error('Backend não encontrado. Execute o build primeiro.'));
        return;
      }

      backendProcess = spawn('node', [backendMainPath], {
        cwd: path.dirname(backendMainPath),
        stdio: 'inherit',
        env: { ...process.env, NODE_ENV: 'production', PORT: String(BACKEND_PORT) },
      });

      backendProcess.on('error', (error: Error) => {
        console.error(`❌ Erro ao iniciar backend: ${error.message}`);
        safeReject(error);
      });

      backendProcess.on('exit', (code) => {
        // Limpa o timeout quando o backend sai
        cleanup();
        
        // Se o backend sair antes do timeout, isso indica falha na inicialização
        // Mesmo código 0 é problemático se ocorrer durante a inicialização
        if (!hasResolvedOrRejected) {
          if (code !== 0 && code !== null) {
            console.error(`❌ Backend encerrado com código ${code}`);
            safeReject(new Error(`Backend falhou ao iniciar com código de saída ${code}`));
          } else {
            console.error(`❌ Backend encerrado inesperadamente durante a inicialização (código ${code})`);
            safeReject(new Error('Backend encerrou antes de completar a inicialização'));
          }
        }
      });

      timeoutId = setTimeout(() => {
        // Verifica se o processo ainda está rodando antes de resolver
        if (backendProcess && !backendProcess.killed && backendProcess.exitCode === null) {
          console.log('✅ Backend iniciado');
          safeResolve();
        } else {
          safeReject(new Error('Backend não está rodando após o timeout'));
        }
      }, 2000);
    }
  });
}

/**
 * Para o processo do backend
 */
function stopBackend() {
  if (backendProcess) {
    console.log('🛑 Encerrando backend...');
    backendProcess.kill('SIGTERM');
    backendProcess = null;
  }
}

/**
 * Cria a janela principal da aplicação
 */
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js'),
      webSecurity: true,
    },
    icon: path.join(__dirname, '../assets/icon.png'), // Opcional
    show: false, // Não mostra até carregar
  });

  // Mostra a janela quando estiver pronta
  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
  });

  // Em desenvolvimento: carrega do Vite
  if (isDev) {
    const viteUrl = `http://localhost:${FRONTEND_PORT}`;
    console.log(`🔗 Carregando frontend de: ${viteUrl}`);
    mainWindow.loadURL(viteUrl);
    mainWindow.webContents.openDevTools();
  } else {
    // Em produção: carrega arquivo estático
    const indexPath = path.join(__dirname, '../frontend/dist/index.html');
    console.log(`📦 Carregando frontend de: ${indexPath}`);
    mainWindow.loadFile(indexPath);
  }

  // Tratamento de erros de carregamento
  mainWindow.webContents.on('did-fail-load', (_event, errorCode, errorDescription) => {
    console.error(`❌ Erro ao carregar: ${errorCode} - ${errorDescription}`);
    if (isDev) {
      mainWindow?.webContents.executeJavaScript(`
        document.body.innerHTML = '<div style="padding: 20px; font-family: Arial;">
          <h1>Erro ao conectar ao frontend</h1>
          <p>Certifique-se de que o Vite está rodando na porta ${FRONTEND_PORT}</p>
          <p>Execute: cd frontend && npm run dev</p>
        </div>';
      `);
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// Single instance lock - evita múltiplas instâncias
const gotTheLock = app.requestSingleInstanceLock();

if (!gotTheLock) {
  console.log('⚠️ Outra instância já está rodando. Encerrando...');
  app.quit();
} else {
  app.on('second-instance', () => {
    // Quando outra instância tenta abrir, foca na janela existente
    if (mainWindow) {
      if (mainWindow.isMinimized()) {
        mainWindow.restore();
      }
      mainWindow.focus();
    }
  });

  // Quando o app está pronto
  app.whenReady().then(async () => {
    try {
      // Inicia o backend
      await startBackend();
      
      // Aguarda um pouco para garantir que o backend está pronto
      setTimeout(() => {
        createWindow();
      }, 1000);
    } catch (error) {
      console.error('❌ Erro ao iniciar aplicação:', error);
      app.quit();
    }
  });

  // Quando todas as janelas são fechadas
  app.on('window-all-closed', () => {
    // No macOS, apps geralmente continuam rodando mesmo sem janelas
    if (process.platform !== 'darwin') {
      stopBackend();
      app.quit();
    }
  });

  // No macOS, quando o app é reativado
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });

  // Antes de encerrar, para o backend
  app.on('before-quit', () => {
    stopBackend();
  });

  // Tratamento de erros não capturados
  process.on('uncaughtException', (error) => {
    console.error('❌ Erro não capturado:', error);
  });

  process.on('unhandledRejection', (reason) => {
    console.error('❌ Promise rejeitada não tratada:', reason);
  });
}
