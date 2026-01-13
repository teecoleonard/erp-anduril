/**
 * Serviço para acesso a dialogs do Electron
 * Usado para salvar arquivos, abrir pastas, etc.
 * Acessa a API exposta via preload.ts através de window.electronAPI
 */
class ElectronDialogService {
  private isElectron(): boolean {
    return !!(window as any).electronAPI;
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
      const electronAPI = (window as any).electronAPI;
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
      const electronAPI = (window as any).electronAPI;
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
      const electronAPI = (window as any).electronAPI;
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
      const electronAPI = (window as any).electronAPI;
      await electronAPI.file.save(filePath, data);
    } catch (error) {
      console.error('Erro ao salvar arquivo:', error);
      throw error;
    }
  }
}

export const electronDialogService = new ElectronDialogService();
