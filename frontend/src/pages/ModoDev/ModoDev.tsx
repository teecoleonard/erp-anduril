import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { LoadingSpinner } from '../../components/LoadingSpinner/LoadingSpinner';
import { useDevMode } from '../../hooks/useDevMode';
import { devToolsService, DevLogEntry, DevLogSource } from '../../services/dev-tools.service';
import './ModoDev.css';

const LIMIT_OPTIONS = [100, 200, 500, 1000];
const KNOWN_LEVELS = ['error', 'warn', 'info', 'debug', 'verbose'];

const normalizeLevel = (level?: string | null) => {
  const normalized = (level || 'info').toLowerCase();
  return KNOWN_LEVELS.includes(normalized) ? normalized : 'info';
};

const getLogMessage = (entry: DevLogEntry) => {
  if (typeof entry.message === 'string' && entry.message.length > 0) {
    return entry.message;
  }

  if (typeof entry.raw === 'string' && entry.raw.length > 0) {
    return entry.raw;
  }

  return JSON.stringify(entry, null, 2);
};

export const ModoDev = () => {
  const { isDevModeEnabled } = useDevMode();
  const [source, setSource] = useState<DevLogSource>('stdout');
  const [limit, setLimit] = useState<number>(200);

  const logsQuery = useQuery({
    queryKey: ['dev-logs', source, limit],
    queryFn: () => devToolsService.listarLogs(limit, source),
    enabled: isDevModeEnabled,
    refetchInterval: 3000,
    refetchOnWindowFocus: true,
  });

  const logs = useMemo(() => logsQuery.data?.logs || [], [logsQuery.data]);

  if (!isDevModeEnabled) {
    return (
      <div className="modo-dev-page">
        <div className="page-header">
          <div className="page-header-content">
            <h1>Modo Dev</h1>
            <p>Ative o modo de desenvolvimento na tela de CNAB para acessar esta área.</p>
          </div>
        </div>

        <div className="modo-dev-container">
          <div className="modo-dev-card">
            <h2>Modo desenvolvimento desativado</h2>
            <p>
              Vá em <strong>CNAB</strong> e habilite a opção <strong>Modo desenvolvimento</strong>.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="modo-dev-page">
      <div className="page-header">
        <div className="page-header-content">
          <h1>Modo Dev</h1>
          <p>Logs reais do backend para diagnóstico e debug em tempo real.</p>
        </div>
      </div>

      <div className="modo-dev-container">
        <div className="modo-dev-controls">
          <div className="modo-dev-field">
            <label htmlFor="log-source">Fonte</label>
            <select
              id="log-source"
              value={source}
              onChange={(e) => setSource(e.target.value as DevLogSource)}
            >
              <option value="stdout">Terminal (debug)</option>
              <option value="all">Todos</option>
              <option value="combined">combined.log</option>
              <option value="error">error.log</option>
            </select>
          </div>

          <div className="modo-dev-field">
            <label htmlFor="log-limit">Últimas linhas</label>
            <select
              id="log-limit"
              value={limit}
              onChange={(e) => setLimit(Number(e.target.value))}
            >
              {LIMIT_OPTIONS.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </div>

          <div className="modo-dev-actions">
            <button
              type="button"
              className="btn-primary"
              onClick={() => logsQuery.refetch()}
              disabled={logsQuery.isFetching}
            >
              {logsQuery.isFetching ? 'Atualizando...' : 'Atualizar'}
            </button>
          </div>
        </div>

        <div className="modo-dev-meta">
          <span>
            {logsQuery.data?.total ?? 0} log(s) exibido(s) de <code>{source}</code>
          </span>
          {logsQuery.data?.logsDir && (
            <span>
              Pasta de logs: <code>{logsQuery.data.logsDir}</code>
            </span>
          )}
        </div>

        {logsQuery.isLoading ? (
          <div className="modo-dev-loading">
            <LoadingSpinner message="Carregando logs..." size="small" />
          </div>
        ) : logsQuery.isError ? (
          <div className="modo-dev-error">
            Não foi possível carregar os logs. Verifique se o backend está online.
          </div>
        ) : logs.length === 0 ? (
          <div className="modo-dev-empty">Nenhum log encontrado para os filtros atuais.</div>
        ) : (
          <div className="modo-dev-log-list" aria-label="Logs do backend">
            {logs.map((entry, index) => {
              const level = normalizeLevel(entry.level);
              const origin = entry.origin || 'file';
              const message = getLogMessage(entry);

              return (
                <div
                  key={`${entry.timestamp || 'no-ts'}-${entry.source || origin}-${index}`}
                  className={`modo-dev-log-item modo-dev-log-origin-${origin}`}
                >
                  <div className="modo-dev-log-head">
                    <span className={`modo-dev-level modo-dev-level-${level}`}>
                      {level.toUpperCase()}
                    </span>
                    <span className="modo-dev-time">{entry.timestamp || 'sem timestamp'}</span>
                    <span className="modo-dev-source">{entry.source || origin}</span>
                    {entry.context && <span className="modo-dev-context">{entry.context}</span>}
                  </div>
                  <pre className="modo-dev-message">{message}</pre>
                  {entry.trace && <pre className="modo-dev-trace">{entry.trace}</pre>}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
