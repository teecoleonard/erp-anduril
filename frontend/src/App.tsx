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
import { GerarBoletos } from './pages/GerarBoletos/GerarBoletos';
import { CNAB } from './pages/CNAB/CNAB';
import { Empresa } from './pages/Empresa/Empresa';
import { Admin } from './pages/Admin/Admin';
import { ModoDev } from './pages/ModoDev/ModoDev';
import { exportacaoEventsService } from './services/exportacao-events.service';

function App() {
  const [backendReady, setBackendReady] = useState(false);

  useEffect(() => {
    // Verifica se está rodando no Electron
    if (!window.electronAPI) {
      // Em desenvolvimento web, não mostra loading
      console.log('[App] Ambiente web detectado, sem Electron');
      setBackendReady(true);
      return;
    }

    console.log('[App] Ambiente Electron detectado, aguardando backend...');
    let isReady = false;
    let statusUpdateCount = 0;

    // No Electron, escuta status do backend
    const unsubscribe = window.electronAPI.backend.onStatus((status: { status: string; message: string; progress?: number }) => {
      statusUpdateCount++;
      console.log(`[App] Status ${statusUpdateCount}:`, status);
      
      if (status.status === 'ready') {
        console.log('[App] ✅ Backend está pronto! Abrindo aplicação...');
        isReady = true;
        setBackendReady(true);
      } else if (status.status === 'error') {
        console.error('[App] ❌ Backend reportou erro:', status.message);
        // Em caso de erro, ainda mostra o app após um tempo
        setTimeout(() => {
          if (!isReady) {
            console.warn('[App] Abrindo app mesmo com erro backend...');
            setBackendReady(true);
          }
        }, 5000);
      }
    });

    // Solicita status inicial imediatamente
    console.log('[App] ⏱️ Solicitando status inicial do backend...');
    const startTime = Date.now();
    window.electronAPI.backend.getStatus();

    // Timeout de segurança reduzido para 15 segundos (suficiente para produção)
    const timeoutId = setTimeout(() => {
      if (!isReady) {
        const elapsedTime = Date.now() - startTime;
        console.error(`[App] ⏰ TIMEOUT: Backend não respondeu após ${elapsedTime}ms (${statusUpdateCount} updates recebidos)`);
        console.error('[App] Abrindo app mesmo assim. Verifique logs do backend!');
        // Em último caso, abre o app para diagnóstico
        setBackendReady(true);
      }
    }, 15000); // 15 segundos (reduzido de 30)

    return () => {
      clearTimeout(timeoutId);
      if (unsubscribe) {
        unsubscribe();
      }
    };
  }, []);

  // Conecta ao stream de eventos de exportação quando backend estiver pronto
useEffect(() => {
  if (!backendReady) {
    return;
  }

  console.log('[App] Conectando ao stream de eventos de exportação...');
  exportacaoEventsService.connect();

  return () => {
    console.log('[App] Desconectando do stream de eventos de exportação...');
    exportacaoEventsService.disconnect();
  };
}, [backendReady]);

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
          <Route path="/boletos/gerar" element={<GerarBoletos />} />
          <Route path="/cnab" element={<CNAB />} />
          <Route path="/empresa" element={<Empresa />} />
          <Route path="/modo-dev" element={<ModoDev />} />
          <Route path="/admin" element={<Admin />} />
        </Routes>
      </Layout>
      <Toast />
    </HashRouter>
  );
}

export default App;
