import { useState, useEffect, useRef } from 'react';
import logo from '../../assets/logo.svg';
import './LoadingScreen.css';

interface LoadingLog {
  message: string;
  type: 'info' | 'success' | 'error' | 'warn';
  timestamp: Date;
}

interface BackendStatus {
  status: 'loading' | 'ready' | 'error' | string;
  message: string;
  progress?: number;
}

export const LoadingScreen = () => {
  const [progress, setProgress] = useState(0);
  const [logs, setLogs] = useState<LoadingLog[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [isElectron, setIsElectron] = useState(false);
  const [lastStatusUpdate, setLastStatusUpdate] = useState(0);
  const logsContainerRef = useRef<HTMLDivElement | null>(null);
  const statusTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Auto-progress while waiting for backend status
  useEffect(() => {
    const interval = setInterval(() => {
      setProgress((prev) => {
        // Progresso lento até 85% quando esperando por status
        if (prev < 85) {
          return prev + Math.random() * 5;
        }
        return prev;
      });
    }, 1500);

    return () => clearInterval(interval);
  }, []);

  // Timeout para mostrar mensagem de espera prolongada
  useEffect(() => {
    if (status === 'loading' && logs.length === 0 && lastStatusUpdate === 0) {
      statusTimeoutRef.current = setTimeout(() => {
        addLog('Aguardando resposta do backend...', 'warn');
      }, 5000);
    }

    return () => {
      if (statusTimeoutRef.current) {
        clearTimeout(statusTimeoutRef.current);
      }
    };
  }, [lastStatusUpdate, logs.length, status]);

  const addLog = (message: string, type: 'info' | 'success' | 'error' | 'warn') => {
    setLogs((prev) => {
      const newLog = {
        message,
        type,
        timestamp: new Date(),
      };

      // Evita duplicatas (mesma mensagem em menos de 500ms)
      const isDuplicate = prev.some(
        (log) =>
          log.message === newLog.message &&
          Math.abs(log.timestamp.getTime() - newLog.timestamp.getTime()) < 500
      );

      if (isDuplicate) {
        return prev;
      }

      return [...prev, newLog];
    });
  };

  useEffect(() => {
    // Verifica se está rodando no Electron
    if (!window.electronAPI) {
      setIsElectron(false);
      // Em desenvolvimento web, simula carregamento
      const simulateLoading = () => {
        const steps = [
          { message: 'Inicializando aplicativo...', progress: 10, delay: 500 },
          { message: 'Carregando módulos do sistema...', progress: 25, delay: 1200 },
          { message: 'Verificando dependências...', progress: 40, delay: 1800 },
          { message: 'Conectando ao backend...', progress: 60, delay: 2500 },
          { message: 'Carregando configurações...', progress: 80, delay: 3200 },
          { message: 'Aplicativo pronto!', progress: 100, delay: 3800 },
        ];

        steps.forEach((step) => {
          setTimeout(() => {
            addLog(step.message, step.message.includes('pronto') ? 'success' : 'info');
            setProgress(step.progress);
            if (step.progress === 100) {
              setTimeout(() => setStatus('ready'), 500);
            }
          }, step.delay);
        });
      };

      simulateLoading();
      return;
    }

    setIsElectron(true);
    addLog('Conectando ao backend...', 'info');

    // No Electron, escuta eventos do backend via IPC
    const unsubscribe = window.electronAPI.backend.onStatus((statusData: BackendStatus) => {
      try {
        setLastStatusUpdate(Date.now());
        const { status: backendStatus, message, progress: backendProgress } = statusData;

        // Garante que o progresso nunca volta para trás
        if (backendProgress !== undefined && backendProgress > progress) {
          setProgress(Math.min(backendProgress, 100));
        }

        // Adiciona log com tratamento de erro
        addLog(
          message || 'Sem mensagem',
          backendStatus === 'error' ? 'error' : backendStatus === 'ready' ? 'success' : 'info'
        );

        if (backendStatus === 'ready') {
          setProgress(100);
          setStatus('ready');
        } else if (backendStatus === 'error') {
          setStatus('error');
          setErrorMessage(message || 'Erro desconhecido');
          setProgress(0);
        }
      } catch (error) {
        console.error('Erro ao processar status do backend:', error);
        addLog(
          `Erro ao processar status: ${error instanceof Error ? error.message : String(error)}`,
          'error'
        );
      }
    });

    // Solicita status inicial
    try {
      window.electronAPI.backend.getStatus();
    } catch (error) {
      addLog('Erro ao solicitar status do backend', 'error');
    }

    return () => {
      if (unsubscribe) {
        unsubscribe();
      }
      if (statusTimeoutRef.current) {
        clearTimeout(statusTimeoutRef.current);
      }
    };
  }, []);

  // Scroll automático quando novos logs são adicionados
  useEffect(() => {
    if (logsContainerRef.current) {
      logsContainerRef.current.scrollTop = logsContainerRef.current.scrollHeight;
    }
  }, [logs]);

  // Se estiver pronto, não renderiza nada (deixa o App carregar)
  if (status === 'ready') {
    return null;
  }

  return (
    <div className="loading-screen">
      <div className="loading-screen-content">
        <div className="loading-screen-logo">
          <img src={logo} alt="ERP Anduril" />
        </div>
        <h1 className="loading-screen-title">ERP Anduril</h1>
        <p className="loading-screen-subtitle">Inicializando sistema...</p>

        {/* Barra de progresso */}
        <div className="loading-screen-progress-container">
          <div className="loading-screen-progress-bar">
            <div
              className="loading-screen-progress-fill"
              style={{ width: `${Math.round(progress)}%` }}
            />
          </div>
          <span className="loading-screen-progress-text">{Math.round(progress)}%</span>
        </div>

        {/* Status do backend */}
        {isElectron && (
          <div className="loading-screen-status">
            <span className="loading-screen-status-indicator"></span>
            <span className="loading-screen-status-text">
              {lastStatusUpdate === 0 ? 'Aguardando resposta do backend...' : 'Backend conectado'}
            </span>
          </div>
        )}

        {/* Logs */}
        <div className="loading-screen-logs" ref={logsContainerRef}>
          {logs.length === 0 ? (
            <div className="loading-screen-log-item loading-screen-log-info">
              Aguardando inicialização...
            </div>
          ) : (
            logs.map((log, index) => (
              <div
                key={index}
                className={`loading-screen-log-item loading-screen-log-${log.type}`}
              >
                <span className="loading-screen-log-time">{log.timestamp.toLocaleTimeString()}</span>
                <span className="loading-screen-log-message">{log.message}</span>
              </div>
            ))
          )}
        </div>

        {/* Mensagem de erro */}
        {status === 'error' && (
          <div className="loading-screen-error">
            <p className="loading-screen-error-title">Erro ao inicializar</p>
            <p className="loading-screen-error-message">{errorMessage}</p>
          </div>
        )}
      </div>
    </div>
  );
};
