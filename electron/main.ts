/**
 * Main process do Electron
 * Coordena o ciclo de vida da aplicação e gerencia janelas
 */
import { app, BrowserWindow } from 'electron';
import * as path from 'path';
import { logger } from './modules/logger';
import { BackendManager } from './modules/backend-manager';
import { WindowManager } from './modules/window-manager';
import { IpcHandlers } from './modules/ipc-handlers';

const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged;
const BACKEND_PORT = 3000;

// Instances globais
let mainWindow: BrowserWindow | null = null;
let backendManager: BackendManager | null = null;
let windowManager: WindowManager | null = null;

/**
 * Define o ícone da aplicação no nível do app (affects launcher, taskbar, etc)
 */
function setAppIcon(): void {
  const iconPath = isDev
    ? path.join(__dirname, '..', '..', 'assets', 'icon.ico')
    : path.join(process.resourcesPath, 'assets', 'icon.ico');

  if (process.platform === 'win32') {
    // No Windows, define o app model ID e ícone para launcher/taskbar
    app.setAppUserModelId('com.anduril.erp');
    app.setAboutPanelOptions({
      applicationName: 'ERP Anduril',
      applicationVersion: '0.1.0',
      copyright: '© 2025 Anduril',
      iconPath: iconPath,
    });
    
    logger.info(`[App Icon] App User Model ID definido: com.anduril.erp`);
    logger.info(`[App Icon] Ícone: ${iconPath}`);
  }
}

/**
 * Inicializa a aplicação
 */
function initialize(): void {
  logger.initialize();
  logger.info('Aplicação iniciando...');
  logger.info(`Modo: ${isDev ? 'Desenvolvimento' : 'Produção'}`);
  logger.info(`__dirname: ${__dirname}`);
  logger.info(`process.resourcesPath: ${process.resourcesPath}`);
  logger.info(`app.getAppPath(): ${app.getAppPath()}`);
  logger.info(`app.isPackaged: ${app.isPackaged}`);

  // Define o ícone da aplicação (importante para Windows)
  setAppIcon();
}

/**
 * Cria e inicializa o gerenciador de backend
 */
function initializeBackendManager(): BackendManager {
  const backendPath = isDev
    ? path.join(process.cwd(), 'backend')
    : path.join(process.resourcesPath, 'backend');

  const manager = new BackendManager({
    isDev,
    port: BACKEND_PORT,
    backendPath,
  });

  return manager;
}

/**
 * Cria e inicializa o gerenciador de janelas
 */
function initializeWindowManager(): WindowManager {
  const preloadPath = path.join(__dirname, 'preload.js');
  return new WindowManager({
    isDev,
    preloadPath,
  });
}

/**
 * Inicia o ciclo de vida da aplicação
 */
async function startApp(): Promise<void> {
  try {
    // Inicializa logging
    initialize();

    // Inicializa gerenciadores
    windowManager = initializeWindowManager();
    backendManager = initializeBackendManager();

    // Registra handlers IPC com os gerenciadores
    const ipcHandlers = new IpcHandlers({
      backendManager,
      windowManager,
    });
    ipcHandlers.register();

    // Conecta callbacks de status do BackendManager ao IPC
    backendManager.onStatus((status: string, message: string, progress?: number) => {
      ipcHandlers.sendBackendStatus(status, message, progress);
    });

    // Em desenvolvimento, cria a janela imediatamente
    // Em produção, aguarda o backend estar pronto
    if (isDev) {
      logger.info('Modo desenvolvimento: criando janela imediatamente');
      mainWindow = windowManager.createWindow();

      // Tenta iniciar o backend em background
      backendManager
        .start()
        .then(() => {
          logger.info('Backend iniciado com sucesso');
        })
        .catch((error) => {
          logger.warn(
            `Backend não iniciado: ${error instanceof Error ? error.message : String(error)}`
          );
          logger.warn('Aplicativo continuará funcionando, mas o backend não está disponível');
        });
    } else {
      // Em produção, backend é obrigatório
      logger.info('Iniciando backend...');
      await backendManager.start();
      logger.info('Backend iniciado com sucesso');

      // Cria a janela após o backend estar pronto
      logger.info('Criando janela principal...');
      mainWindow = windowManager.createWindow();
    }
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : String(error);
    const errorStack = error instanceof Error ? error.stack : undefined;
    logger.error(`Erro ao iniciar aplicação: ${errorMsg}`);
    if (errorStack) {
      logger.error(`Stack: ${errorStack}`);
    }

    // Aguarda um pouco antes de fechar
    setTimeout(() => {
      app.quit();
    }, 5000);
  }
}

/**
 * Para o backend ao encerrar
 */
async function cleanup(): Promise<void> {
  if (backendManager) {
    await backendManager.stop();
  }
  await logger.flush();
}

// ===== Lifecycle Hooks =====

// Single instance lock - evita múltiplas instâncias
const gotTheLock = app.requestSingleInstanceLock();

if (!gotTheLock) {
  logger.error('Outra instância já está rodando. Encerrando...');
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
  app.whenReady().then(() => {
    startApp().catch((error) => {
      console.error('Erro ao iniciar app:', error);
    });
  });

  // Quando todas as janelas são fechadas
  app.on('window-all-closed', () => {
    // No macOS, apps geralmente continuam rodando mesmo sem janelas
    if (process.platform !== 'darwin') {
      cleanup().then(() => {
        app.quit();
      });
    }
  });

  // No macOS, quando o app é reativado
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0 && windowManager && mainWindow === null) {
      mainWindow = windowManager.createWindow();
    }
  });

  // Antes de encerrar, para o backend
  app.on('before-quit', () => {
    cleanup().catch((error) => {
      console.error('Erro ao fazer cleanup:', error);
    });
  });

  // Tratamento de erros não capturados
  process.on('uncaughtException', (error) => {
    logger.error(`Erro não capturado: ${error.message}`);
    logger.error(`Stack: ${error.stack}`);
  });

  process.on('unhandledRejection', (reason) => {
    const reasonStr = reason instanceof Error ? reason.message : String(reason);
    logger.error(`Promise rejeitada não tratada: ${reasonStr}`);
    if (reason instanceof Error && reason.stack) {
      logger.error(`Stack: ${reason.stack}`);
    }
  });
}
