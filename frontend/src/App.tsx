import { useState, useEffect } from 'react';
import { HashRouter, Routes, Route } from 'react-router-dom';
import { Layout } from './components/Layout/Layout';
import { Toast } from './components/Toast/Toast';
import { LoadingScreen } from './components/LoadingScreen/LoadingScreen';
import { Dashboard } from './pages/Dashboard/Dashboard';
import { Clientes } from './pages/Clientes/Clientes';
import { Terrenos } from './pages/Terrenos/Terrenos';
import { Contratos } from './pages/Contratos/Contratos';
import { Boletos } from './pages/Boletos/Boletos';
import { CNAB } from './pages/CNAB/CNAB';
import { Empresa } from './pages/Empresa/Empresa';
import { Admin } from './pages/Admin/Admin';

function App() {
  const [backendReady, setBackendReady] = useState(false);

  useEffect(() => {
    // Verifica se está rodando no Electron
    if (!window.electronAPI) {
      // Em desenvolvimento web, não mostra loading
      setBackendReady(true);
      return;
    }

    let isReady = false;

    // No Electron, escuta status do backend
    const unsubscribe = window.electronAPI.backend.onStatus((status: { status: string; message: string; progress?: number }) => {
      console.log('[App] Status recebido do backend:', status);
      if (status.status === 'ready') {
        console.log('[App] Backend está pronto! Abrindo aplicação...');
        isReady = true;
        setBackendReady(true);
      } else if (status.status === 'error') {
        console.error('[App] Backend reportou erro:', status.message);
        // Em caso de erro, ainda mostra o app após um tempo
        // para que o usuário veja a mensagem de erro no loading screen
        setTimeout(() => {
          if (!isReady) {
            console.warn('[App] Backend com erro, mas abrindo app mesmo assim após 3 segundos...');
            setBackendReady(true);
          }
        }, 3000);
      }
    });

    // Solicita status inicial - isso deve retornar o status atual do backend
    // Se o backend já estiver pronto, receberemos 'ready' imediatamente
    console.log('[App] Solicitando status inicial do backend...');
    window.electronAPI.backend.getStatus();

    // Timeout de segurança: apenas para desenvolvimento ou casos extremos
    // Em produção, o backend deve estar pronto antes da janela abrir
    // Mas mantemos um timeout muito longo (30s) como fallback de segurança
    const timeoutId = setTimeout(() => {
      if (!isReady) {
        console.error('[App] TIMEOUT: Backend não respondeu após 30 segundos!');
        console.error('[App] Isso pode indicar um problema. Abrindo app mesmo assim...');
        // Em último caso, abre o app para que o usuário veja o que está acontecendo
        setBackendReady(true);
      }
    }, 30000); // 30 segundos - muito mais tempo para produção

    return () => {
      clearTimeout(timeoutId);
      if (unsubscribe) {
        unsubscribe();
      }
    };
  }, []);

  // Mostra loading screen enquanto backend não está pronto
  if (!backendReady) {
    return <LoadingScreen />;
  }

  return (
    <HashRouter>
      <Layout>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/clientes" element={<Clientes />} />
          <Route path="/terrenos" element={<Terrenos />} />
          <Route path="/contratos" element={<Contratos />} />
          <Route path="/boletos" element={<Boletos />} />
          <Route path="/cnab" element={<CNAB />} />
          <Route path="/empresa" element={<Empresa />} />
          <Route path="/admin" element={<Admin />} />
        </Routes>
      </Layout>
      <Toast />
    </HashRouter>
  );
}

export default App;
