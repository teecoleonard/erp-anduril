/**
 * Serviço para acesso a dialogs do Electron
 * Usado para salvar arquivos, abrir pastas, etc.
 * Acessa a API exposta via preload.ts através de window.electronAPI
 */
class ElectronDialogService {
  private isElectron(): boolean {
    return window.electronAPI !== undefined;
  }

  /**
   * Abre dialog para o usuário escolher onde salvar um arquivo
   * 
   * @param defaultPath - Caminho padrão e nome do arquivo
   * @returns Caminho completo escolhido ou null se cancelado
   */
  async showSaveDialog(defaultPath: string): Promise<string | null> {
    if (!this.isElectron()) {
      throw new Error('Funcionalidade disponível apenas no Electron');
    }

    try {
      const electronAPI = window.electronAPI!;
      const result = await electronAPI.dialog.showSaveDialog({
        defaultPath,
        filters: [
          { name: 'CNAB Files', extensions: ['txt', 'REM'] },
          { name: 'All Files', extensions: ['*'] },
        ],
      });

      if (result.canceled) {
        return null;
      }

      return result.filePath || null;
    } catch (error) {
      console.error('Erro ao abrir save dialog:', error);
      throw error;
    }
  }

  /**
   * Abre dialog para o usuário escolher uma pasta
   * 
   * @returns Caminho da pasta escolhida ou null se cancelado
   */
  async showOpenDirectoryDialog(): Promise<string | null> {
    if (!this.isElectron()) {
      throw new Error('Funcionalidade disponível apenas no Electron');
    }

    try {
      const electronAPI = window.electronAPI!;
      const result = await electronAPI.dialog.showOpenDirectoryDialog();

      if (result.canceled || !result.filePaths || result.filePaths.length === 0) {
        return null;
      }

      return result.filePaths[0];
    } catch (error) {
      console.error('Erro ao abrir directory dialog:', error);
      throw error;
    }
  }

  /**
   * Abre dialog para o usuário escolher um arquivo
   * 
   * @returns Caminho do arquivo escolhido ou null se cancelado
   */
  async showOpenDialog(): Promise<string | null> {
    if (!this.isElectron()) {
      throw new Error('Funcionalidade disponível apenas no Electron');
    }

    try {
      const electronAPI = window.electronAPI!;
      const result = await electronAPI.dialog.showOpenDialog({
        properties: ['openFile'],
        filters: [
          { name: 'CNAB Return Files', extensions: ['txt', 'REM', 'ret'] },
          { name: 'All Files', extensions: ['*'] },
        ],
      });

      if (result.canceled) {
        return null;
      }

      return result.filePaths[0] || null;
    } catch (error) {
      console.error('Erro ao abrir file dialog:', error);
      throw error;
    }
  }

  /**
   * Salva arquivo no sistema de arquivos
   * 
   * @param filePath - Caminho completo do arquivo
   * @param data - Conteúdo do arquivo
   */
  async saveFile(filePath: string, data: string): Promise<void> {
    if (!this.isElectron()) {
      throw new Error('Funcionalidade disponível apenas no Electron');
    }

    try {
      console.log('[ElectronDialogService] ========== saveFile ==========');
      console.log('[ElectronDialogService] filePath:', filePath);
      console.log('[ElectronDialogService] data type:', typeof data);
      console.log('[ElectronDialogService] data length:', data ? data.length : 'undefined');
      console.log('[ElectronDialogService] data is null:', data === null);
      console.log('[ElectronDialogService] data is undefined:', data === undefined);
      console.log('[ElectronDialogService] data first 100 chars:', data ? data.substring(0, 100) : 'N/A');

      const electronAPI = window.electronAPI!;
      
      // DEBUG: Construir o payload exatamente como será enviado
      const payload = { filePath, data };
      console.log('[ElectronDialogService] Payload a enviar:');
      console.log('[ElectronDialogService] - keys:', Object.keys(payload));
      console.log('[ElectronDialogService] - filePath value:', payload.filePath);
      console.log('[ElectronDialogService] - data value sample:', payload.data ? (payload.data as string).substring(0, 50) : 'UNDEFINED');
      
      console.log('[ElectronDialogService] Chamando electronAPI.file.save()...');
      await electronAPI.file.save(filePath, data);
      
      console.log('[ElectronDialogService] ✅ Arquivo salvo com sucesso!');
      console.log('[ElectronDialogService] =============================');
    } catch (error) {
      console.error('[ElectronDialogService] ❌ ERRO em saveFile:');
      console.error('[ElectronDialogService] - Tipo:', error?.constructor?.name);
      console.error('[ElectronDialogService] - Mensagem:', (error as any)?.message);
      console.error('[ElectronDialogService] - Erro completo:', error);
      console.error('[ElectronDialogService] - Stack:', (error as any)?.stack);
      throw error;
    }
  }
}

export const electronDialogService = new ElectronDialogService();
