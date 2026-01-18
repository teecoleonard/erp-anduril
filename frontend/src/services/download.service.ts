import api from './api';
import { electronDialogService } from './electron-dialog.service';

/**
 * Serviço de download e salvamento de arquivos
 * Utiliza o Electron quando disponível, senão usa download do navegador
 */
class DownloadService {
  private isElectron(): boolean {
    return window.electronAPI !== undefined;
  }

  /**
   * Baixa e salva a remessa gerada
   * 
   * @param boletoIds - IDs dos boletos
   * @param bancoCodigo - Código do banco
   * @param extensao - Extensão do arquivo (txt ou REM)
   * @param nomeArquivo - Nome do arquivo (opcional)
   * @returns nome do arquivo salvo
   */
  async downloadRemessa(
    boletoIds: number[],
    bancoCodigo: number | undefined,
    extensao: 'txt' | 'REM',
    nomeArquivo?: string,
    dataInicial?: string,
    dataFinal?: string,
    serieTitulos?: string
  ): Promise<string> {
    try {
      // Gerar nome padrão se não fornecido
      const ext = extensao === 'REM' ? 'REM' : 'txt';
      const hoje = new Date();
      const ano = hoje.getFullYear();
      const mes = String(hoje.getMonth() + 1).padStart(2, '0');
      const dia = String(hoje.getDate()).padStart(2, '0');
      const hora = String(hoje.getHours()).padStart(2, '0');
      const nomeDefault = `CBR${ano}${mes}${dia}${hora}.${ext}`;
      const nomeArquivoFinal = nomeArquivo?.trim() || nomeDefault;

      // 1. Gerar remessa no backend
      const response = await api.post('/cnab/remessa/gerar', {
        boleto_ids: boletoIds,
        banco_codigo: bancoCodigo,
        data_inicial: dataInicial?.trim() || undefined,
        data_final: dataFinal?.trim() || undefined,
        serie_titulos: serieTitulos?.trim() || undefined,
        nome_arquivo: nomeArquivoFinal,
        extensao_arquivo: extensao,
      });

      const { conteudo } = response.data;

      // 2. Se está no Electron, usa dialog nativo
      if (this.isElectron()) {
        const filePath = await electronDialogService.showSaveDialog(nomeArquivoFinal);

        if (!filePath) {
          throw new Error('Operação cancelada pelo usuário');
        }

        await electronDialogService.saveFile(filePath, conteudo);
        return filePath;
      }

      // 3. Se está no navegador, usa download direto (Blob)
      return this.downloadViaBrowser(conteudo, nomeArquivoFinal);
    } catch (error) {
      const apiError = error as any;
      if (apiError.message === 'Operação cancelada pelo usuário') {
        throw error;
      }
      if (apiError?.response?.data?.message) {
        throw new Error(apiError.response.data.message);
      }
      throw error;
    }
  }

  /**
   * Faz download direto do navegador criando um Blob
   * 
   * @param conteudo - Conteúdo do arquivo
   * @param nomeArquivo - Nome sugerido do arquivo
   * @returns Caminho (simulado) do arquivo
   */
  private async downloadViaBrowser(conteudo: string, nomeArquivo: string): Promise<string> {
    return new Promise((resolve, reject) => {
      try {
        // Criar blob com o conteúdo
        const blob = new Blob([conteudo], { type: 'text/plain' });
        
        // Criar URL para download
        const url = URL.createObjectURL(blob);
        
        // Criar elemento <a> temporário para disparar download
        const link = document.createElement('a');
        link.href = url;
        link.download = nomeArquivo;
        
        // Adicionar ao DOM, clicar e remover
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        
        // Liberar URL após o navegador processar o download
        setTimeout(() => {
          URL.revokeObjectURL(url);
        }, 100);
        
        // Esperar um tempo para o navegador processar o download antes de resolver
        setTimeout(() => {
          resolve(`Downloads/${nomeArquivo} (salvo na pasta Downloads do navegador)`);
        }, 1000);
      } catch (error) {
        console.error('Erro ao fazer download:', error);
        reject(new Error('Erro ao fazer download do arquivo'));
      }
    });
  }

  /**
   * Abre dialog para selecionar arquivo de retorno
   * 
   * @returns Caminho do arquivo escolhido ou null
   */
  async selectRetornoFile(): Promise<string | null> {
    try {
      if (this.isElectron()) {
        return await electronDialogService.showOpenDialog();
      }

      // No navegador, usar input file tradicional
      return this.selectFileViaBrowser();
    } catch (error) {
      throw error;
    }
  }

  /**
   * Abre input file tradicional do navegador
   * 
   * @returns Caminho do arquivo (simulado) ou null
   */
  private selectFileViaBrowser(): Promise<string | null> {
    return new Promise((resolve) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.txt,.REM,.ret';
      input.onchange = (e: any) => {
        const file = e.target.files?.[0];
        if (file) {
          resolve(file.name);
        } else {
          resolve(null);
        }
      };
      input.click();
    });
  }
}

export default new DownloadService();
