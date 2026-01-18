import { useState, useEffect, useRef } from 'react';
import logo from '../../assets/logo.svg';
import './LoadingScreen.css';

interface LoadingLog {
  message: string;
  type: 'info' | 'success' | 'error' | 'warn';
  timestamp: Date;
}

export const LoadingScreen = () => {
  const [progress, setProgress] = useState(0);
  const [logs, setLogs] = useState<LoadingLog[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const logsContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    // Verifica se está rodando no Electron
    if (!window.electronAPI) {
      // Em desenvolvimento web, simula carregamento
      const simulateLoading = () => {
        const steps = [
          { message: 'Inicializando aplicativo...', progress: 10 },
          { message: 'Carregando módulos do sistema...', progress: 25 },
          { message: 'Verificando dependências...', progress: 40 },
          { message: 'Conectando ao backend...', progress: 60 },
          { message: 'Carregando configurações...', progress: 80 },
          { message: 'Aplicativo pronto!', progress: 100 },
        ];

        steps.forEach((step, index) => {
          setTimeout(() => {
            setLogs((prev) => [
              ...prev,
              {
                message: step.message,
                type: index === steps.length - 1 ? 'success' : 'info',
                timestamp: new Date(),
              },
            ]);
            setProgress(step.progress);
            if (index === steps.length - 1) {
              setTimeout(() => setStatus('ready'), 500);
            }
          }, index * 800);
        });
      };

      simulateLoading();
      return;
    }

    // No Electron, escuta eventos do backend via IPC
    const unsubscribe = window.electronAPI.backend.onStatus((status) => {
      try {
        const { status: backendStatus, message, progress: backendProgress } = status;

        // Adiciona log com tratamento de erro
        setLogs((prev) => {
          const newLog = {
            message: message || 'Sem mensagem',
            type: (backendStatus === 'error' ? 'error' : backendStatus === 'ready' ? 'success' : 'info') as 'info' | 'success' | 'error' | 'warn',
            timestamp: new Date(),
          };
          
          // Evita duplicatas (mesma mensagem em menos de 1 segundo)
          const isDuplicate = prev.some(
            (log) => log.message === newLog.message && 
            Math.abs(log.timestamp.getTime() - newLog.timestamp.getTime()) < 1000
          );
          
          if (isDuplicate) {
            return prev;
          }
          
          return [...prev, newLog];
        });

        if (backendProgress !== undefined) {
          setProgress(backendProgress);
        }

        if (backendStatus === 'ready') {
          setStatus('ready');
        } else if (backendStatus === 'error') {
          setStatus('error');
          setErrorMessage(message || 'Erro desconhecido');
        }
      } catch (error) {
        console.error('Erro ao processar status do backend:', error);
        // Adiciona log de erro mesmo em caso de falha
        setLogs((prev) => [
          ...prev,
          {
            message: `Erro ao processar status: ${error instanceof Error ? error.message : String(error)}`,
            type: 'error' as const,
            timestamp: new Date(),
          },
        ]);
      }
    });

    // Solicita status inicial
    window.electronAPI.backend.getStatus();

    return () => {
      if (unsubscribe) {
        unsubscribe();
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
              style={{ width: `${progress}%` }}
            />
          </div>
          <span className="loading-screen-progress-text">{progress}%</span>
        </div>

        {/* Logs */}
        <div 
          className="loading-screen-logs"
          ref={logsContainerRef}
        >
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
                <span className="loading-screen-log-time">
                  {log.timestamp.toLocaleTimeString()}
                </span>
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
