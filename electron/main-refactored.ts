/**
 * Main Electron Process - ERP Anduril
 * Refatorado para melhor manutenibilidade e profissionalismo
 */

import { app } from 'electron';
import * as path from 'path';
import { logger } from './modules/logger';
import { BackendManager } from './modules/backend-manager';
import { WindowManager } from './modules/window-manager';
import { IpcHandlers } from './modules/ipc-handlers';

// Constants
const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged;
const BACKEND_PORT = 3000;

// Global instances
let backendManager: BackendManager;
let windowManager: WindowManager;
let ipcHandlers: IpcHandlers;

/**
 * Inicialização da aplicação
 */
async function initializeApp(): Promise<void> {
  try {
    logger.info('='.repeat(60));
    logger.info('ERP Anduril - Electron Application');
    logger.info(`Mode: ${isDev ? 'Development' : 'Production'}`);
    logger.info(`Platform: ${process.platform}`);
    logger.info(`Node: ${process.version}`);
    logger.info(`Electron: ${process.versions.electron}`);
    logger.info('='.repeat(60));

    // Inicializar logger com async
    await logger.initialize();

    // Criar window manager
    windowManager = new WindowManager({
      isDev,
      preloadPath: path.join(__dirname, 'preload.js'),
    });

    // Criar backend manager
    backendManager = new BackendManager({
      isDev,
      port: BACKEND_PORT,
      backendPath: isDev ? path.join(process.cwd(), 'backend') : path.join(process.resourcesPath, 'backend'),
    });

    // Criar IPC handlers
    ipcHandlers = new IpcHandlers({
      backendManager,
      windowManager,
    });

    // Conectar status do backend para a janela
    backendManager.onStatus((status, message, progress) => {
      ipcHandlers.sendBackendStatus(status, message, progress);
    });

    // Registrar handlers de IPC
    ipcHandlers.register();

    // Criar janela principal
    windowManager.createWindow();

    // Iniciar backend
    logger.info('Iniciando backend...');
    await backendManager.start();

    logger.info('Aplicação inicializada com sucesso');
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    logger.error(`Falha ao inicializar aplicação: ${message}`);
    
    // Mostrar erro na janela se existir
    if (windowManager?.exists()) {
      ipcHandlers.sendBackendStatus('error', `Falha ao inicializar: ${message}`);
    }

    throw error;
  }
}

/**
 * Quando Electron termina de inicializar
 */
app.on('ready', async () => {
  try {
    await initializeApp();
  } catch (error) {
    logger.error(`Falha crítica na inicialização: ${error}`);
    app.quit();
  }
});

/**
 * Quando todas as janelas são fechadas
 */
app.on('window-all-closed', () => {
  logger.info('Todas as janelas fechadas');
  
  // No macOS, aplicação continua ativa até Cmd+Q
  if (process.platform !== 'darwin') {
    shutdown();
  }
});

/**
 * Quando aplicação volta a ser ativa (macOS)
 */
app.on('activate', () => {
  logger.info('Aplicação reativada');
  
  if (!windowManager?.exists()) {
    initializeApp().catch((error) => {
      logger.error(`Erro ao reativar: ${error}`);
    });
  } else {
    windowManager.show();
  }
});

/**
 * Single instance lock (previne múltiplas instâncias)
 */
const gotTheLock = app.requestSingleInstanceLock();

if (!gotTheLock) {
  logger.warn('Outra instância já está rodando');
  app.quit();
} else {
  app.on('second-instance', () => {
    logger.info('Segunda instância detectada, mostrando janela principal');
    if (windowManager?.exists()) {
      windowManager.show();
    }
  });
}

/**
 * Graceful shutdown
 */
function shutdown(): void {
  logger.info('Iniciando shutdown...');

  // Parar backend
  if (backendManager) {
    backendManager.stop();
  }

  // Flush logs
  logger.flush().then(() => {
    logger.info('Shutdown completo');
    app.quit();
  });
}

/**
 * Handle SIGTERM/SIGINT
 */
process.on('SIGTERM', () => {
  logger.info('SIGTERM recebido');
  shutdown();
});

process.on('SIGINT', () => {
  logger.info('SIGINT recebido');
  shutdown();
});

/**
 * Handle uncaught exceptions
 */
process.on('uncaughtException', (error: Error) => {
  logger.error(`Uncaught Exception: ${error.message}`);
  logger.error(error.stack || '');
  shutdown();
});

/**
 * Handle unhandled promise rejections
 */
process.on('unhandledRejection', (reason: unknown) => {
  logger.error(`Unhandled Rejection: ${reason}`);
  shutdown();
});
