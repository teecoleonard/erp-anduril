/// <reference types="./vite-env" />
/// <reference types="./types/electron" />
import React from 'react';
import ReactDOM from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import App from './App';
import './styles/buttons.css';
import './index.css';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      // Aumenta retries e adiciona delay para dar tempo ao backend iniciar
      retry: (failureCount, error: any) => {
        // Se for erro de conexão (backend não disponível), tenta mais vezes
        if (error?.code === 'ERR_NETWORK' || error?.request) {
          return failureCount < 5; // Tenta até 5 vezes para erros de conexão
        }
        // Para outros erros, tenta apenas 1 vez
        return failureCount < 1;
      },
      retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 5000), // Exponential backoff: 1s, 2s, 4s, 5s, 5s
      // Não falha silenciosamente em erros de conexão - permite que a UI continue funcionando
      throwOnError: false,
    },
  },
});

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </React.StrictMode>,
);


