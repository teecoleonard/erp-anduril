import React, { useState, useEffect } from 'react';
import { useNotification } from '../../hooks/useNotification';
import { configService } from '../../services/config.service';
import { electronDialogService } from '../../services/electron-dialog.service';
import { notificationService } from '../../services/notification.service';
import { useDevMode } from '../../hooks/useDevMode';
import api from '../../services/api';
import './Admin.css';

interface BackupItem {
  nome: string;
  tamanho: number;
  dataCriacao: string;
  dataFormatada: string;
}

export const Admin: React.FC = () => {
  const { success, error: showError, warning } = useNotification();
  const { isDevModeEnabled, setDevModeEnabled } = useDevMode();
  const [backups, setBackups] = useState<BackupItem[]>([]);
  const [ultimoBackup, setUltimoBackup] = useState<BackupItem | null>(null);
  const [loading, setLoading] = useState(false);
  const [selecionado, setSelecionado] = useState<string | null>(null);
  const [fazendoBackup, setFazendoBackup] = useState(false);
  const [restaurando, setRestaurando] = useState(false);
  const [exportacaoPasta, setExportacaoPasta] = useState<string | null>(null);
  const [isSavingPasta, setIsSavingPasta] = useState(false);
  const [pastaManual, setPastaManual] = useState<string>('');
  const [isElectron, setIsElectron] = useState(false);

  // Carregar backups e pasta de exportação ao montar componente
  useEffect(() => {
    carregarBackups();
    carregarPasta();
    // Verificar se está no Electron
    setIsElectron(!!(window as any).electronAPI);
  }, []);

  const carregarPasta = async () => {
    try {
      const pasta = await configService.getExportacaoPasta();
      setExportacaoPasta(pasta);
      if (pasta) {
        setPastaManual(pasta);
      }
    } catch (error) {
      console.error('Erro ao carregar pasta de exportação:', error);
    }
  };

  const handleAbrirDialogPasta = async () => {
    if (!isElectron) {
      return; // No navegador, apenas permite digitar
    }

    try {
      // Abrir dialog nativo do Windows para escolher pasta
      const pasta = await electronDialogService.showOpenDirectoryDialog();
      if (pasta) {
        // Preencher o campo com o caminho escolhido
        setPastaManual(pasta);
      }
    } catch (error: any) {
      console.error('Erro ao abrir dialog de pasta:', error);
      notificationService.error(
        'Erro ao abrir seletor de pasta',
        error?.message || 'Não foi possível abrir o seletor de pasta'
      );
    }
  };

  const handleConfigurarPasta = async () => {
    const pasta = pastaManual.trim();
    
    if (!pasta) {
      notificationService.error(
        'Caminho inválido',
        'Por favor, escolha ou digite o caminho da pasta'
      );
      return;
    }

    try {
      setIsSavingPasta(true);
      await configService.setExportacaoPasta(pasta);
      setExportacaoPasta(pasta);
      
      // Forçar atualização imediata dos arquivos
      await api.post('/exportacao/forcar-atualizacao');
      
      notificationService.success(
        'Pasta configurada',
        `Arquivos Excel serão salvos automaticamente em: ${pasta}`
      );
      
      // Limpar campo após salvar
      setPastaManual('');
    } catch (error: any) {
      console.error('Erro ao configurar pasta:', error);
      const errorMessage = error?.message || error?.response?.data?.message || 'Erro ao configurar pasta de exportação';
      notificationService.error(
        'Erro ao configurar pasta',
        errorMessage
      );
    } finally {
      setIsSavingPasta(false);
    }
  };

  const carregarBackups = async () => {
    try {
      setLoading(true);
      const response = await api.get('/backup/listar');
      const backupsOrdenados = (response.data.backups || []).sort(
        (a: BackupItem, b: BackupItem) =>
          new Date(b.dataCriacao).getTime() - new Date(a.dataCriacao).getTime()
      );

      setBackups(backupsOrdenados);

      if (backupsOrdenados.length > 0) {
        setUltimoBackup(backupsOrdenados[0]);
      }
    } catch (err: any) {
      showError(
        'Erro ao carregar backups',
        err.response?.data?.message || 'Não foi possível carregar o histórico de backups'
      );
    } finally {
      setLoading(false);
    }
  };

  const formatarTamanho = (bytes: number): string => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
  };

  const handleFazerBackup = async () => {
    try {
      setFazendoBackup(true);
      const response = await api.post('/backup/manual');
      
      success(
        '✓ Backup criado com sucesso!',
        `Arquivo: ${response.data.data?.nome} (${formatarTamanho(response.data.data?.tamanho)})`
      );

      // Recarregar lista
      await carregarBackups();
      setSelecionado(null);
    } catch (error: any) {
      showError(
        'Erro ao criar backup',
        error.response?.data?.message || 'Não foi possível criar o backup'
      );
    } finally {
      setFazendoBackup(false);
    }
  };

  const handleRestaurar = async () => {
    if (!selecionado) {
      warning('Selecione um backup', 'Escolha um backup para restaurar');
      return;
    }

    const confirmar = window.confirm(
      `Deseja restaurar o backup:\n${selecionado}?\n\nO aplicativo será recarregado após a restauração.`
    );

    if (!confirmar) return;

    try {
      setRestaurando(true);
      await api.post('/backup/restaurar', { nome: selecionado });

      success(
        '✓ Backup restaurado com sucesso!',
        'O aplicativo será recarregado em 3 segundos...'
      );

      // Recarregar aplicação após 3 segundos
      setTimeout(() => {
        window.location.reload();
      }, 3000);
    } catch (error: any) {
      setRestaurando(false);
      
      showError(
        'Erro ao restaurar backup',
        error.response?.data?.message || 
        'Não foi possível restaurar o backup. Por favor, reabra o aplicativo.'
      );
    }
  };

  const handleToggleDevMode = () => {
    const novoValor = !isDevModeEnabled;
    setDevModeEnabled(novoValor);

    notificationService.info(
      'Modo desenvolvimento',
      novoValor
        ? 'Ativado. O menu "Modo Dev" está disponível na barra superior.'
        : 'Desativado. O menu "Modo Dev" foi ocultado.',
    );
  };

  return (
    <div className="admin-container">
      <div className="admin-header">
        <h1>Gerenciamento de Backups e Exportação Automática</h1>
      </div>

      <div className="admin-devmode-section">
        <div>
          <h2>Modo desenvolvimento</h2>
          <p>Habilita o menu "Modo Dev" para visualizar logs reais do backend.</p>
        </div>
        <button
          type="button"
          className={`btn btn-secondary admin-devmode-toggle ${isDevModeEnabled ? 'active' : ''}`}
          onClick={handleToggleDevMode}
          data-testid="admin-toggle-dev-mode-btn"
        >
          {isDevModeEnabled ? 'Ligado' : 'Desligado'}
        </button>
      </div>

      {/* Grid com as duas seções principais */}
      <div className="admin-grid">
        {/* Seção de Status */}
        <div className="backup-status-section">
          <h2>📦 Status dos Backups</h2>

          {ultimoBackup ? (
            <div className="ultimo-backup-info">
              <div className="status-header">
                <span className="status-badge">✓ Último backup automático</span>
              </div>
              <div className="status-details">
                <p>
                  <strong>Data:</strong> {ultimoBackup.dataFormatada}
                </p>
                <p>
                  <strong>Tamanho:</strong> {formatarTamanho(ultimoBackup.tamanho)}
                </p>
              </div>
            </div>
          ) : (
            <div className="info-message">
              <p>Nenhum backup encontrado</p>
            </div>
          )}

          <button
            className="btn btn-primary"
            onClick={handleFazerBackup}
            disabled={fazendoBackup}
          >
            {fazendoBackup ? 'Criando backup...' : '💾 Fazer Backup Agora'}
          </button>
        </div>

        {/* Seção de Exportação Automática */}
        <div className="exportacao-section">
        <h2>📊 Exportação Automática de Excel</h2>
        <div className="exportacao-content">
          <div className="exportacao-pasta-config-small">
            <div className="pasta-info-small">
              <label className="pasta-label-small">Pasta de Exportação:</label>
              <input
                type="text"
                className="pasta-input-small"
                placeholder={isElectron ? "Clique para escolher uma pasta..." : "Ex: C:\\Users\\Usuario\\Documents\\Exportacoes"}
                value={pastaManual || exportacaoPasta || ''}
                onChange={(e) => setPastaManual(e.target.value)}
                onClick={isElectron ? handleAbrirDialogPasta : undefined}
                readOnly={isElectron}
                disabled={isSavingPasta}
                onKeyPress={(e) => {
                  if (e.key === 'Enter' && !isElectron) {
                    handleConfigurarPasta();
                  }
                }}
              />
            </div>
            <button
              className="btn btn-primary btn-small"
              onClick={handleConfigurarPasta}
              disabled={isSavingPasta}
            >
              {isSavingPasta ? 'Configurando...' : exportacaoPasta ? 'Alterar Pasta' : 'Configurar Pasta'}
            </button>
          </div>
          {exportacaoPasta && (
            <div className="exportacao-info-small">
              <p className="exportacao-text-small">✓ Arquivos salvos automaticamente:</p>
              <ul className="exportacao-list-small">
                <li>relatorio_completo.xlsx</li>
              </ul>
              <p className="exportacao-note-small">
                Atualizados automaticamente quando há mudanças no banco de dados.
              </p>
            </div>
          )}
        </div>
      </div>
      </div>

      {/* Seção de Histórico */}
      <div className="backup-history-section">
        <h2>📋 Histórico de Backups</h2>

        {loading ? (
          <div className="info-message">
            <p>Carregando backups...</p>
          </div>
        ) : backups.length === 0 ? (
          <div className="info-message">
            <p>Nenhum backup disponível</p>
          </div>
        ) : (
          <>
            <div className="backups-list">
              {backups.map((backup) => (
                <div
                  key={backup.nome}
                  className={`backup-item ${selecionado === backup.nome ? 'selecionado' : ''}`}
                  onClick={() => setSelecionado(backup.nome)}
                >
                  <div className="backup-item-content">
                    <div className="backup-nome">
                      <input
                        type="radio"
                        name="backup"
                        value={backup.nome}
                        checked={selecionado === backup.nome}
                        onChange={() => setSelecionado(backup.nome)}
                        className="backup-radio"
                      />
                      <span className="backup-filename">{backup.nome}</span>
                    </div>
                    <div className="backup-info">
                      <span className="backup-data">{backup.dataFormatada}</span>
                      <span className="backup-tamanho">{formatarTamanho(backup.tamanho)}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <button
              className="btn btn-success"
              onClick={handleRestaurar}
              disabled={!selecionado || restaurando}
            >
              {restaurando ? 'Restaurando...' : '🔄 Restaurar Backup Selecionado'}
            </button>
          </>
        )}
      </div>

    </div>
  );
};

export default Admin;
