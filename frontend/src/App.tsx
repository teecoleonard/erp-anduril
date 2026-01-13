import { HashRouter, Routes, Route } from 'react-router-dom';
import { Layout } from './components/Layout/Layout';
import { Toast } from './components/Toast/Toast';
import { Dashboard } from './pages/Dashboard/Dashboard';
import { Clientes } from './pages/Clientes/Clientes';
import { Terrenos } from './pages/Terrenos/Terrenos';
import { Contratos } from './pages/Contratos/Contratos';
import { Boletos } from './pages/Boletos/Boletos';
import { CNAB } from './pages/CNAB/CNAB';
import { Empresa } from './pages/Empresa/Empresa';
import { Admin } from './pages/Admin/Admin';

function App() {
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
