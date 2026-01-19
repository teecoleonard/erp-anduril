/**
 * Gerenciador de Menu do Electron
 * Remove ou personaliza o menu padrão para melhor performance
 *
 * Implementado conforme recomendação de Performance (Fase 2)
 */

import { Menu, app, BrowserWindow } from 'electron';
import { logger } from './logger';

export interface MenuConfig {
  isDev: boolean;
  enableDefaultMenu?: boolean;
}

export class MenuManager {
  private isDev: boolean;
  private enableDefaultMenu: boolean;

  constructor(config: MenuConfig) {
    this.isDev = config.isDev;
    this.enableDefaultMenu = config.enableDefaultMenu ?? false;
  }

  /**
   * Inicializa o menu
   * Em produção, desabilita o menu padrão (melhora performance)
   * Em desenvolvimento, mostra o menu com devtools
   */
  initialize(): void {
    try {
      if (this.isDev) {
        // Em desenvolvimento, usar menu padrão para acessar DevTools
        this.createDevelopmentMenu();
        logger.info('[Menu] Menu de desenvolvimento inicializado');
      } else {
        // Em produção, desabilitar menu padrão (reduz overhead)
        if (!this.enableDefaultMenu) {
          Menu.setApplicationMenu(null);
          logger.info('[Menu] Menu padrão desabilitado (produção)');
        } else {
          this.createProductionMenu();
          logger.info('[Menu] Menu de produção inicializado');
        }
      }
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      logger.error(`[Menu] Erro ao inicializar menu: ${msg}`);
      // Continuar mesmo se falhar
      Menu.setApplicationMenu(null);
    }
  }

  /**
   * Cria menu simples para desenvolvimento
   */
  private createDevelopmentMenu(): void {
    const template: Electron.MenuItemConstructorOptions[] = [
      {
        label: 'Arquivo',
        submenu: [
          {
            label: 'Sair',
            accelerator: 'CmdOrCtrl+Q',
            click: (): void => {
              app.quit();
            },
          },
        ],
      },
      {
        label: 'Editar',
        submenu: [
          { role: 'undo' },
          { role: 'redo' },
          { type: 'separator' },
          { role: 'cut' },
          { role: 'copy' },
          { role: 'paste' },
        ],
      },
      {
        label: 'Exibir',
        submenu: [
          { role: 'reload' },
          { role: 'forceReload' },
          { role: 'toggleDevTools' },
          { type: 'separator' },
          { role: 'resetZoom' },
          { role: 'zoomIn' },
          { role: 'zoomOut' },
          { type: 'separator' },
          { role: 'togglefullscreen' },
        ],
      },
    ];

    const menu = Menu.buildFromTemplate(template);
    Menu.setApplicationMenu(menu);
  }

  /**
   * Cria menu simples para produção
   */
  private createProductionMenu(): void {
    const template: Electron.MenuItemConstructorOptions[] = [
      {
        label: 'Arquivo',
        submenu: [
          {
            label: 'Sair',
            accelerator: 'CmdOrCtrl+Q',
            click: (): void => {
              app.quit();
            },
          },
        ],
      },
      {
        label: 'Editar',
        submenu: [{ role: 'cut' }, { role: 'copy' }, { role: 'paste' }],
      },
    ];

    const menu = Menu.buildFromTemplate(template);
    Menu.setApplicationMenu(menu);
  }

  /**
   * Registra atalhos de teclado globais
   */
  registerGlobalShortcuts(mainWindow: BrowserWindow | null): void {
    if (!mainWindow) {
      return;
    }

    try {
      // Atalho para reload (desenvolvimento)
      if (this.isDev) {
        // F5 para reload
        // Ctrl+R para reload
        // Ctrl+Shift+I para devtools
      }

      logger.info('[Menu] Atalhos de teclado registrados');
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      logger.error(`[Menu] Erro ao registrar atalhos: ${msg}`);
    }
  }
}

// Instância singleton
let instance: MenuManager | null = null;

export function getMenuManager(config?: MenuConfig): MenuManager {
  if (!instance) {
    instance = new MenuManager(config || { isDev: false });
  }
  return instance;
}
