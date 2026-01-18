import { BrowserWindow } from 'electron';
import * as path from 'path';
import { logger } from './logger';

export interface WindowManagerOptions {
  isDev: boolean;
  preloadPath?: string;
}

export class WindowManager {
  private mainWindow: BrowserWindow | null = null;
  private options: WindowManagerOptions;

  constructor(options: WindowManagerOptions) {
    this.options = options;
  }

  /**
   * Cria a janela principal
   */
  createWindow(): BrowserWindow {
    logger.info('[Window] Criando janela principal...');

    const preloadPath = this.options.preloadPath || path.join(__dirname, 'preload.js');

    this.mainWindow = new BrowserWindow({
      width: 1400,
      height: 900,
      minWidth: 1000,
      minHeight: 600,
      webPreferences: {
        preload: preloadPath,
        nodeIntegration: false,
        contextIsolation: true,
        sandbox: true,
        webSecurity: !this.options.isDev, // Desabilita em desenvolvimento para hot reload
      },
    });

    // Carregar conteúdo
    if (this.options.isDev) {
      // Em desenvolvimento, carrega do Vite dev server
      logger.info('[Window] Carregando do Vite dev server (http://localhost:5173)');
      this.mainWindow.loadURL('http://localhost:5173');
      this.mainWindow.webContents.openDevTools();
    } else {
      // Em produção, carrega do arquivo compilado
      const indexPath = path.join(__dirname, '..', 'frontend', 'dist', 'index.html');
      logger.info(`[Window] Carregando de: ${indexPath}`);
      this.mainWindow.loadFile(indexPath);
    }

    // Monitorar quando janela é fechada
    this.mainWindow.on('closed', () => {
      logger.info('[Window] Janela principal fechada');
      this.mainWindow = null;
    });

    logger.info('[Window] Janela principal criada com sucesso');
    return this.mainWindow;
  }

  /**
   * Obtém a janela principal
   */
  getMainWindow(): BrowserWindow | null {
    return this.mainWindow;
  }

  /**
   * Mostra a janela principal
   */
  show(): void {
    if (this.mainWindow) {
      if (this.mainWindow.isMinimized()) {
        this.mainWindow.restore();
      }
      this.mainWindow.focus();
      logger.info('[Window] Janela mostrada');
    }
  }

  /**
   * Verifica se a janela principal existe e está visível
   */
  exists(): boolean {
    return this.mainWindow !== null && !this.mainWindow.isDestroyed();
  }

  /**
   * Envia mensagem para a janela principal
   */
  send(channel: string, ...args: unknown[]): void {
    if (this.mainWindow && !this.mainWindow.isDestroyed()) {
      this.mainWindow.webContents.send(channel, ...args);
    }
  }
}
