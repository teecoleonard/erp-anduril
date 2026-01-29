import { BrowserWindow, app } from 'electron';
import * as path from 'path';
import * as fs from 'fs';
import { logger } from './logger';
import { getWindowStateManager, WindowState } from './window-state';

export interface WindowManagerOptions {
  isDev: boolean;
  preloadPath?: string;
}

export class WindowManager {
  private mainWindow: BrowserWindow | null = null;
  private options: WindowManagerOptions;
  private windowStateManager = getWindowStateManager();
  private windowState: WindowState;

  constructor(options: WindowManagerOptions) {
    this.options = options;
    // Carregar estado salvo da janela
    this.windowState = this.windowStateManager.loadState();
  }

  private getIconPath(): string {
    // Em desenvolvimento: buscar de electron/assets/
    if (this.options.isDev) {
      const devIconPath = path.join(__dirname, '..', '..', 'assets', 'icon.ico');
      logger.debug(`[Window] Procurando ícone em DEV: ${devIconPath}`);
      
      if (fs.existsSync(devIconPath)) {
        logger.info(`[Window] Ícone encontrado (DEV): ${devIconPath}`);
        return devIconPath;
      }
      logger.warn(`[Window] Ícone não encontrado em DEV: ${devIconPath}`);
    }

    // Em produção: buscar de process.resourcesPath/assets/
    const prodIconPath = path.join(process.resourcesPath || '', 'assets', 'icon.ico');
    logger.debug(`[Window] Procurando ícone em PROD: ${prodIconPath}`);
    
    if (fs.existsSync(prodIconPath)) {
      logger.info(`[Window] Ícone encontrado (PROD): ${prodIconPath}`);
      return prodIconPath;
    }
    logger.warn(`[Window] Ícone não encontrado em PROD: ${prodIconPath}`);

    // Fallback: retornar caminho mesmo que não exista (Electron usará padrão)
    return prodIconPath;
  }

  /**
   * Cria a janela principal com estado restaurado
   */
  createWindow(): BrowserWindow {
    logger.info('[Window] Criando janela principal...');

    const preloadPath = this.options.preloadPath || path.join(__dirname, 'preload.js');

    // Usar estado restaurado ou valores padrão
    const iconPath = this.getIconPath();
    
    const windowConfig = {
      x: this.windowState.x,
      y: this.windowState.y,
      width: this.windowState.width,
      height: this.windowState.height,
      minWidth: 1000,
      minHeight: 600,
      icon: iconPath,
      webPreferences: {
        preload: preloadPath,
        nodeIntegration: false,
        contextIsolation: false, // Desabilitar context isolation para permitir eventos de teclado
        sandbox: false, // Desabilitar sandbox para permitir eventos normais
        webSecurity: !this.options.isDev,
        enableRemoteModule: false,
      },
    };

    this.mainWindow = new BrowserWindow(windowConfig);

    // Restaurar estado maximizado/fullscreen
    if (this.windowState.maximized) {
      this.mainWindow.maximize();
    }
    if (this.windowState.fullscreen) {
      this.mainWindow.setFullScreen(true);
    }

    // Carregar conteúdo
    if (this.options.isDev) {
      // Em desenvolvimento, carrega do Vite dev server
      logger.info('[Window] Carregando do Vite dev server (http://localhost:5173)');
      this.mainWindow.loadURL('http://localhost:5173');
      this.mainWindow.webContents.openDevTools();
    } else {
      // Em produção, carrega do arquivo compilado dentro do asar
      // Usar app.getAppPath() que retorna o diretório raiz da aplicação
      const appPath = app.getAppPath();
      const indexPath = path.join(appPath, 'frontend', 'dist', 'index.html');
      logger.info(`[Window] Carregando de: ${indexPath}`);
      this.mainWindow.loadFile(indexPath);
    }

    // Listener para salvar estado ao redimensionar
    this.mainWindow.on('resized', () => {
      this.saveWindowState();
    });

    // Listener para salvar estado ao mover
    this.mainWindow.on('moved', () => {
      this.saveWindowState();
    });

    // Listener para salvar estado ao maximizar/restaurar
    this.mainWindow.on('maximize', () => {
      this.saveWindowState();
    });

    this.mainWindow.on('unmaximize', () => {
      this.saveWindowState();
    });

    this.mainWindow.on('enter-full-screen', () => {
      this.saveWindowState();
    });

    this.mainWindow.on('leave-full-screen', () => {
      this.saveWindowState();
    });

    // Monitorar quando janela é fechada
    this.mainWindow.on('closed', () => {
      logger.info('[Window] Janela principal fechada');
      this.mainWindow = null;
    });

    logger.info('[Window] Janela principal criada com sucesso');
    return this.mainWindow;
  }

  /**
   * Salva o estado atual da janela
   */
  private saveWindowState(): void {
    if (!this.mainWindow || this.mainWindow.isDestroyed()) {
      return;
    }

    try {
      const bounds = this.mainWindow.getBounds();

      this.windowState = {
        x: bounds.x,
        y: bounds.y,
        width: bounds.width,
        height: bounds.height,
        maximized: this.mainWindow.isMaximized(),
        fullscreen: this.mainWindow.isFullScreen(),
      };

      this.windowStateManager.saveState(this.windowState);
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      logger.error(`[Window] Erro ao salvar estado: ${msg}`);
    }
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
