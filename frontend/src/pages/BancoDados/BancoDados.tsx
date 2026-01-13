import { useState, useEffect } from 'react';
import { databaseService, DatabaseInfo, BackupInfo } from '../../services/database.service';
import { notificationService } from '../../services/notification.service';
import { formatBytes, formatDate } from '../../utils/formatters';
import './BancoDados.css';

declare global {
  interface Window {
    electron?: {
      openPath: (path: string) => Promise<void>;
      showOpenDialog: (options: {
        title: string;
        defaultPath?: string;
        properties: string[];
      }) => Promise<{ canceled: boolean; filePaths: string[] }>;
    };
  }
}

export const BancoDados = () => {
  const [databaseInfo, setDatabaseInfo] = useState<DatabaseInfo | null>(null);
  const [backups, setBackups] = useState<BackupInfo[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isCreatingBackup, setIsCreatingBackup] = useState(false);
  const [newPath, setNewPath] = useState('');
  const [isChangingLocation, setIsChangingLocation] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const [info, backupsList] = await Promise.all([
        databaseService.getInfo(),
        databaseService.listBackups(),
      ]);
      setDatabaseInfo(info);
      setBackups(backupsList);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Erro ao carregar dados';
      setError(errorMessage);
      console.error('Erro ao carregar dados do banco:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleOpenDatabaseFolder = async () => {
    if (!databaseInfo) return;
    
    try {
      if (window.electron?.openPath) {
        const dir = databaseInfo.path.substring(0, databaseInfo.path.lastIndexOf('\\') || databaseInfo.path.lastIndexOf('/'));
        await window.electron.openPath(dir);
      } else {
        // Fallback: copiar caminho para clipboard
        navigator.clipboard.writeText(databaseInfo.path);
        notificationService.success('✓ Caminho copiado', databaseInfo.path);
      }
    } catch (err) {
      console.error('Erro ao abrir pasta do banco:', err);
      notificationService.error('Erro ao abrir pasta', 'Caminho: ' + databaseInfo.path);
    }
  };

  const handleOpenBackupsFolder = async () => {
    if (!databaseInfo) return;
    
    try {
      if (window.electron?.openPath) {
        await window.electron.openPath(databaseInfo.backupsDir);
      } else {
        // Fallback: copiar caminho para clipboard
        navigator.clipboard.writeText(databaseInfo.backupsDir);
        notificationService.success('✓ Caminho copiado', databaseInfo.backupsDir);
      }
    } catch (err) {
      console.error('Erro ao abrir pasta de backups:', err);
      notificationService.error('Erro ao abrir pasta', 'Caminho: ' + databaseInfo.backupsDir);
    }
  };

  const handleCreateBackup = async () => {
    try {
      setIsCreatingBackup(true);
      setError(null);
      setSuccess(null);
      const result = await databaseService.createBackup();
      setSuccess(`Backup criado com sucesso: ${result.path}`);
      await loadData(); // Recarregar lista de backups
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Erro ao criar backup';
      setError(errorMessage);
      console.error('Erro ao criar backup:', err);
    } finally {
      setIsCreatingBackup(false);
    }
  };

  const handleSelectNewPath = async () => {
    if (!window.electron?.showOpenDialog) {
      notificationService.warning('Seleção de pasta não disponível', 'Digite o caminho manualmente.');
      return;
    }

    try {
      const result = await window.electron.showOpenDialog({
        title: 'Selecione a pasta para o banco de dados',
        properties: ['openDirectory'],
      });

      if (!result.canceled && result.filePaths.length > 0) {
        const selectedPath = result.filePaths[0];
        const dbPath = selectedPath.endsWith('.sqlite')
          ? selectedPath
          : `${selectedPath}/database.sqlite`;
        setNewPath(dbPath);
      }
    } catch (err) {
      console.error('Erro ao selecionar pasta:', err);
      notificationService.error('Erro ao selecionar pasta', err instanceof Error ? err.message : 'Erro desconhecido');
    }
  };

  const handleChangeLocation = async () => {
    if (!newPath.trim()) {
      setError('Por favor, informe o novo caminho');
      return;
    }

    if (!window.confirm(
      `Tem certeza que deseja alterar a localização do banco de dados?\n\n` +
      `Nova localização: ${newPath}\n\n` +
      `IMPORTANTE: Você precisará reiniciar o backend para aplicar as alterações.`
    )) {
      return;
    }

    try {
      setIsChangingLocation(true);
      setError(null);
      setSuccess(null);
      const result = await databaseService.changeLocation(newPath);
      setSuccess(`${result.message}\n\n${result.note}`);
      setNewPath('');
      await loadData();
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Erro ao alterar localização';
      setError(errorMessage);
      console.error('Erro ao alterar localização:', err);
    } finally {
      setIsChangingLocation(false);
    }
  };

  if (isLoading) {
    return (
      <div className="banco-dados-page">
        <h1>Gerenciamento de Banco de Dados</h1>
        <p>Carregando...</p>
      </div>
    );
  }

  return (
    <div className="banco-dados-page">
      <div className="banco-dados-header">
        <h1>Gerenciamento de Banco de Dados</h1>
        <button className="btn-secondary" onClick={loadData}>
          Atualizar
        </button>
      </div>

      {error && (
        <div className="alert alert-error">
          <strong>Erro:</strong> {error}
        </div>
      )}

      {success && (
        <div className="alert alert-success">
          <strong>Sucesso:</strong> {success.split('\n').map((line, i) => (
            <div key={i}>{line}</div>
          ))}
        </div>
      )}

      {databaseInfo && (
        <div className="banco-dados-section">
          <h2>Informações do Banco de Dados</h2>
          <div className="info-card">
            <div className="info-row">
              <strong>Caminho:</strong>
              <span className="info-value">{databaseInfo.path}</span>
              <button className="btn-small" onClick={handleOpenDatabaseFolder}>
                Abrir Pasta
              </button>
            </div>
            <div className="info-row">
              <strong>Tamanho:</strong>
              <span className="info-value">{formatBytes(databaseInfo.size)}</span>
            </div>
            <div className="info-row">
              <strong>Última Modificação:</strong>
              <span className="info-value">{formatDate(databaseInfo.lastModified)}</span>
            </div>
            <div className="info-row">
              <strong>Pasta de Backups:</strong>
              <span className="info-value">{databaseInfo.backupsDir}</span>
              <button className="btn-small" onClick={handleOpenBackupsFolder}>
                Abrir Pasta
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="banco-dados-section">
        <h2>Backups</h2>
        <div className="backup-actions">
          <button
            className="btn-primary"
            onClick={handleCreateBackup}
            disabled={isCreatingBackup}
          >
            {isCreatingBackup ? 'Criando Backup...' : 'Criar Backup Manual'}
          </button>
        </div>

        {backups.length === 0 ? (
          <p className="no-backups">Nenhum backup encontrado.</p>
        ) : (
          <div className="backups-list">
            <table className="backups-table">
              <thead>
                <tr>
                  <th>Nome do Arquivo</th>
                  <th>Data de Criação</th>
                  <th>Tamanho</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {backups.map((backup) => (
                  <tr key={backup.caminho}>
                    <td>{backup.nome}</td>
                    <td>{formatDate(backup.dataModificacao)}</td>
                    <td>{formatBytes(backup.tamanho)}</td>
                    <td>
                      {window.electron?.openPath && (
                        <button
                          className="btn-small"
                          onClick={() => window.electron?.openPath(backup.caminho.substring(0, backup.caminho.lastIndexOf('\\') || backup.caminho.lastIndexOf('/')))}
                        >
                          Abrir Pasta
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="banco-dados-section">
        <h2>Alterar Localização do Banco de Dados</h2>
        <div className="warning-box">
          <strong>⚠️ Atenção:</strong> Alterar a localização do banco de dados requer reinicialização do backend.
          Certifique-se de fazer um backup antes de alterar a localização.
        </div>
        <div className="change-location-form">
          <div className="form-group">
            <label htmlFor="newPath">Novo Caminho:</label>
            <div className="input-group">
              <input
                type="text"
                id="newPath"
                value={newPath}
                onChange={(e) => setNewPath(e.target.value)}
                placeholder="C:\caminho\para\database.sqlite"
                className="form-input"
              />
              {window.electron?.showOpenDialog && (
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={handleSelectNewPath}
                >
                  Selecionar Pasta
                </button>
              )}
            </div>
          </div>
          <button
            className="btn-primary"
            onClick={handleChangeLocation}
            disabled={isChangingLocation || !newPath.trim()}
          >
            {isChangingLocation ? 'Alterando...' : 'Alterar Localização'}
          </button>
        </div>
      </div>
    </div>
  );
};
