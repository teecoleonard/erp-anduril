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
      console.log('[DownloadService] ========== INICIANDO downloadRemessa ==========');
      console.log('[DownloadService] Parâmetros:');
      console.log('[DownloadService] - boletoIds:', boletoIds);
      console.log('[DownloadService] - bancoCodigo:', bancoCodigo);
      console.log('[DownloadService] - extensao:', extensao);
      console.log('[DownloadService] - nomeArquivo:', nomeArquivo);
      console.log('[DownloadService] - dataInicial:', dataInicial);
      console.log('[DownloadService] - dataFinal:', dataFinal);

      // Gerar nome padrão se não fornecido
      const ext = extensao === 'REM' ? 'REM' : 'txt';
      const hoje = new Date();
      const ano = hoje.getFullYear();
      const mes = String(hoje.getMonth() + 1).padStart(2, '0');
      const dia = String(hoje.getDate()).padStart(2, '0');
      const hora = String(hoje.getHours()).padStart(2, '0');
      const nomeDefault = `CBR${ano}${mes}${dia}${hora}.${ext}`;
      const nomeArquivoFinal = nomeArquivo?.trim() || nomeDefault;

      console.log('[DownloadService] - Nome arquivo final:', nomeArquivoFinal);

      // 1. Gerar remessa no backend
      console.log('[DownloadService] Chamando /cnab/remessa/gerar no backend...');
      const response = await api.post('/cnab/remessa/gerar', {
        boleto_ids: boletoIds,
        banco_codigo: bancoCodigo,
        data_inicial: dataInicial?.trim() || undefined,
        data_final: dataFinal?.trim() || undefined,
        serie_titulos: serieTitulos?.trim() || undefined,
        nome_arquivo: nomeArquivoFinal,
        extensao_arquivo: extensao,
      });

      console.log('[DownloadService] Resposta do backend recebida');
      console.log('[DownloadService] - Response.data keys:', Object.keys(response.data));
      console.log('[DownloadService] - Response.data completo:', JSON.stringify(response.data, null, 2));

      const { conteudo } = response.data;

      console.log('[DownloadService] - conteudo type:', typeof conteudo);
      console.log('[DownloadService] - conteudo length:', conteudo ? (conteudo as string).length : 'undefined');
      console.log('[DownloadService] - conteudo value:', conteudo ? (conteudo as string).substring(0, 100) + '...' : 'UNDEFINED');

      if (!conteudo) {
        console.error('[DownloadService] ❌ ERRO: conteudo é undefined ou vazio!');
        throw new Error('Remessa gerada mas conteúdo vazio. Verifique os logs do backend.');
      }
      return await this.salvarConteudoArquivo(conteudo, nomeArquivoFinal);
    } catch (error) {
      console.error('[DownloadService] ❌ ERRO em downloadRemessa:');
      const apiError = error as any;
      console.error('[DownloadService] - Tipo:', error?.constructor?.name);
      console.error('[DownloadService] - Mensagem:', apiError?.message);
      console.error('[DownloadService] - Erro completo:', apiError);
      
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
   * Salva um conteúdo de texto usando o fluxo padrão (Electron ou navegador)
   *
   * @param conteudo - Conteúdo do arquivo
   * @param nomeArquivo - Nome sugerido do arquivo
   * @returns Caminho/nome do arquivo salvo
   */
  async salvarConteudoArquivo(conteudo: string, nomeArquivo: string): Promise<string> {
    if (!conteudo) {
      throw new Error('Conteúdo de arquivo vazio para download.');
    }

    if (this.isElectron()) {
      console.log('[DownloadService] Ambiente: Electron');
      const filePath = await electronDialogService.showSaveDialog(nomeArquivo);

      if (!filePath) {
        throw new Error('Operação cancelada pelo usuário');
      }

      console.log('[DownloadService] Salvando arquivo em:', filePath);
      console.log('[DownloadService] Tamanho do conteúdo:', conteudo.length, 'bytes');

      await electronDialogService.saveFile(filePath, conteudo);

      console.log('[DownloadService] ✅ Arquivo salvo com sucesso!');
      console.log('[DownloadService] ==================================================');
      return filePath;
    }

    console.log('[DownloadService] Ambiente: Navegador');
    return this.downloadViaBrowser(conteudo, nomeArquivo);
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

