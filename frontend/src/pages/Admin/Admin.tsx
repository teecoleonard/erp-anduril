import React, { useState, useEffect } from 'react';
import { useNotification } from '../../hooks/useNotification';
import api from '../../services/api';
import './Admin.css';

interface BackupItem {
  nome: string;
  tamanho: number;
  dataCriacao: string;
  dataFormatada: string;
}

export const Admin: React.FC = () => {
  const { notifications, success, error: showError, warning } = useNotification();
  const [backups, setBackups] = useState<BackupItem[]>([]);
  const [ultimoBackup, setUltimoBackup] = useState<BackupItem | null>(null);
  const [loading, setLoading] = useState(false);
  const [selecionado, setSelecionado] = useState<string | null>(null);
  const [fazendoBackup, setFazendoBackup] = useState(false);
  const [restaurando, setRestaurando] = useState(false);

  // Carregar backups ao montar componente
  useEffect(() => {
    carregarBackups();
  }, []);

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

  return (
    <div className="admin-container">
      <div className="admin-header">
        <h1>🔧 Painel Admin - Gerenciamento de Backups</h1>
      </div>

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

      {/* Notificações */}
      {notifications.map((notif) => (
        <div key={notif.id} className={`notification notification-${notif.type}`}>
          <div className="notification-content">
            <h4>{notif.title}</h4>
            <p>{notif.message}</p>
          </div>
          <button
            className="notification-close"
            onClick={() => {}}
          >
            ✕
          </button>
        </div>
      ))}
    </div>
  );
};

export default Admin;
