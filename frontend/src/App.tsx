import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { Layout } from './components/Layout/Layout';
import { Dashboard } from './pages/Dashboard/Dashboard';
import { Clientes } from './pages/Clientes/Clientes';
import { Terrenos } from './pages/Terrenos/Terrenos';
import { Contratos } from './pages/Contratos/Contratos';
import { Boletos } from './pages/Boletos/Boletos';
import { CNAB } from './pages/CNAB/CNAB';

function App() {
  return (
    <BrowserRouter>
      <Layout>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/clientes" element={<Clientes />} />
          <Route path="/terrenos" element={<Terrenos />} />
          <Route path="/contratos" element={<Contratos />} />
          <Route path="/boletos" element={<Boletos />} />
          <Route path="/cnab" element={<CNAB />} />
        </Routes>
      </Layout>
    </BrowserRouter>
  );
}

export default App;
