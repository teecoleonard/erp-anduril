import { ipcMain, dialog, shell, SaveDialogOptions, OpenDialogOptions } from 'electron';
import { BackendManager } from './backend-manager';
import { WindowManager } from './window-manager';
import { logger } from './logger';

export interface DialogResult {
  canceled: boolean;
  filePath?: string;
  filePaths?: string[];
}

export interface IpcHandlersOptions {
  backendManager: BackendManager;
  windowManager: WindowManager;
}

export class IpcHandlers {
  private options: IpcHandlersOptions;

  constructor(options: IpcHandlersOptions) {
    this.options = options;
  }

  /**
   * Registra todos os handlers de IPC
   */
  register(): void {
    logger.info('[IPC] Registrando handlers...');

    // Handler para solicitar status do backend (listener para send)
    ipcMain.on('backend:getStatus', () => {
      logger.debug('[IPC] Requisição de status do backend recebida');
      const isReady = this.options.backendManager.isReady();
      
      // Responde imediatamente ao request
      this.sendBackendStatus(
        isReady ? 'ready' : 'loading',
        isReady ? 'Backend pronto' : 'Inicializando backend...',
        isReady ? 100 : 50
      );
      
      // Se ainda não está pronto, envia status de loading com progresso
      if (!isReady) {
        setTimeout(() => {
          this.sendBackendStatus('loading', 'Ainda inicializando...', 75);
        }, 2000);
      }
    });

    // Handler para mostrar dialog de salvar arquivo
    ipcMain.handle(
      'dialog:show-save-dialog',
      async (_event, options: SaveDialogOptions): Promise<DialogResult> => {
        try {
          logger.debug('[IPC] Show save dialog solicitado');
          const result = await dialog.showSaveDialog(
            this.options.windowManager.getMainWindow()!,
            options
          );
          return result;
        } catch (error) {
          logger.error(`[IPC] Erro no save dialog: ${error}`);
          throw error;
        }
      }
    );

    // Handler para mostrar dialog de abrir arquivo
    ipcMain.handle(
      'dialog:show-open-dialog',
      async (_event, options: OpenDialogOptions): Promise<DialogResult> => {
        try {
          logger.debug('[IPC] Show open dialog solicitado');
          const result = await dialog.showOpenDialog(
            this.options.windowManager.getMainWindow()!,
            options
          );
          return result;
        } catch (error) {
          logger.error(`[IPC] Erro no open dialog: ${error}`);
          throw error;
        }
      }
    );

    // Handler para mostrar dialog de abrir diretório
    ipcMain.handle(
      'dialog:show-open-directory-dialog',
      async (_event, options?: OpenDialogOptions): Promise<DialogResult> => {
        try {
          logger.debug('[IPC] Show directory dialog solicitado');
          const result = await dialog.showOpenDialog(this.options.windowManager.getMainWindow()!, {
            ...options,
            properties: ['openDirectory'],
          });
          return result;
        } catch (error) {
          logger.error(`[IPC] Erro no directory dialog: ${error}`);
          throw error;
        }
      }
    );

    // Handler para salvar arquivo
    ipcMain.handle('file:save', async (_event, payload: any) => {
      try {
        // DEBUG: Log do payload recebido
        logger.info(`[IPC file:save] Payload recebido: ${typeof payload}`);
        logger.debug(`[IPC file:save] Payload completo: ${JSON.stringify(payload, null, 2)}`);

        // Validar que o payload foi passado corretamente
        if (!payload || typeof payload !== 'object') {
          logger.error(`[IPC file:save] Payload inválido: ${typeof payload}`);
          throw new TypeError('Payload deve ser um objeto com { filePath, data }');
        }

        const { filePath, data } = payload;

        logger.debug(`[IPC file:save] filePath: "${filePath}" (tipo: ${typeof filePath})`);
        logger.debug(`[IPC file:save] data: ${data ? `${(data as string).length} bytes` : 'undefined'} (tipo: ${typeof data})`);

        // Validar tipos dos parâmetros
        if (typeof filePath !== 'string') {
          logger.error(`[IPC file:save] filePath não é string: ${typeof filePath}`);
          throw new TypeError(`filePath deve ser string, recebeu ${typeof filePath}`);
        }
        if (typeof data !== 'string') {
          logger.error(`[IPC file:save] data não é string: ${typeof data}, valor: ${JSON.stringify(data)}`);
          throw new TypeError(`data deve ser string, recebeu ${typeof data}`);
        }

        // Validar que não estão vazios
        if (!filePath.trim()) {
          logger.error('[IPC file:save] filePath está vazio');
          throw new Error('filePath não pode estar vazio');
        }
        if (!data) {
          logger.error('[IPC file:save] data está vazio');
          throw new Error('data (conteúdo do arquivo) não pode estar vazio');
        }

        logger.info(`[IPC file:save] Salvando arquivo: ${filePath} (${data.length} bytes)`);
        const fs = await import('fs');
        await fs.promises.writeFile(filePath, data);
        logger.info(`[IPC file:save] Arquivo salvo com sucesso: ${filePath}`);
        return { success: true, filePath };
      } catch (error) {
        const errorMsg = error instanceof Error ? error.message : String(error);
        logger.error(`[IPC file:save] Erro ao salvar arquivo: ${errorMsg}`);
        logger.error(`[IPC file:save] Stack: ${error instanceof Error ? error.stack : 'N/A'}`);
        throw error;
      }
    });

    // Handler para abrir arquivo/pasta no explorador
    ipcMain.handle('shell:open-path', async (_event, path: string) => {
      try {
        logger.debug(`[IPC] Abrindo path: ${path}`);
        await shell.openPath(path);
        return { success: true };
      } catch (error) {
        logger.error(`[IPC] Erro ao abrir path: ${error}`);
        throw error;
      }
    });

    // Handler para abrir URL no navegador padrão
    ipcMain.on('shell:openExternal', async (_event, url: string) => {
      try {
        logger.debug(`[IPC] Abrindo URL no navegador: ${url}`);
        await shell.openExternal(url);
      } catch (error) {
        logger.error(`[IPC] Erro ao abrir URL: ${error}`);
      }
    });

    logger.info('[IPC] Handlers registrados com sucesso');
  }

  /**
   * Envia evento de status do backend para a janela
   */
  sendBackendStatus(status: string, message: string, progress?: number): void {
    this.options.windowManager.send('backend:status', {
      status,
      message,
      progress,
    });
  }
}
