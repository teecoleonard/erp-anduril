import { useNavigate } from 'react-router-dom';
import { useCadastroContratual } from '../../hooks/useCadastroContratual';
import { useTerrenos } from '../../hooks/useTerrenos';
import { useContratos } from '../../hooks/useContratos';
import { useBoletos } from '../../hooks/useBoletos';
import { LoadingSpinner } from '../../components/LoadingSpinner/LoadingSpinner';
import './Dashboard.css';

export const Dashboard = () => {
  const navigate = useNavigate();
  const { listQuery: clientesQuery } = useCadastroContratual();
  const { listQuery: terrenosQuery } = useTerrenos();
  const { listQuery: contratosQuery } = useContratos();
  const { listQuery: boletosQuery } = useBoletos();

  const isLoading =
    clientesQuery.isLoading ||
    terrenosQuery.isLoading ||
    contratosQuery.isLoading ||
    boletosQuery.isLoading;

  if (isLoading) {
    return (
      <div className="dashboard dashboard-loading">
        <LoadingSpinner message="Carregando dashboard..." />
      </div>
    );
  }

  const clientes = clientesQuery.data || [];
  const terrenos = terrenosQuery.data || [];
  const contratos = contratosQuery.data || [];
  const boletos = boletosQuery.data || [];

  const terrenosDisponiveis = terrenos.filter((t) => t.status === 'disponivel').length;
  const boletosAbertos = boletos.filter((b) => b.status === 'aberto').length;
  const boletosLiquidados = boletos.filter((b) => b.status === 'liquidado' || b.status === 'baixado').length;
  const boletosVencidos = boletos.filter((b) => b.status === 'vencido').length;
  const contratosAVencer = contratos.filter((c) => c.status === 'a_vencer').length;
  const contratosVencidos = contratos.filter((c) => c.status === 'vencido').length;

  return (
    <div className="dashboard">
      <div className="dashboard-header">
        <h1>Dashboard</h1>
        <div className="dashboard-header-actions">
          <button className="btn-danger" onClick={() => navigate('/empresa')}>
            Dados da Empresa
          </button>
        </div>
      </div>

      {/* Stats Section */}
      <div className="dashboard-stats">
        <div className="dashboard-card">
          <h3>Clientes</h3>
          <p className="dashboard-number">{clientes.length}</p>
        </div>
        <div className="dashboard-card">
          <h3>Terrenos Disponíveis</h3>
          <p className="dashboard-number">{terrenosDisponiveis}</p>
          <p className="dashboard-subtitle">de {terrenos.length} total</p>
        </div>
        <div className="dashboard-card">
          <h3>Contratos</h3>
          <p className="dashboard-number">{contratos.length}</p>
          <p className="dashboard-subtitle">{contratosAVencer} a vencer | {contratosVencidos} vencidos</p>
        </div>
        <div className="dashboard-card">
          <h3>Boletos</h3>
          <p className="dashboard-number">{boletosAbertos}</p>
          <p className="dashboard-subtitle">{boletosLiquidados} liquidados | {boletosVencidos} vencidos</p>
        </div>
      </div>

      {/* Readme Section */}
      <div className="dashboard-readme">
        <h2>Sobre o Sistema</h2>
        <div className="dashboard-readme-content">
          <div className="dashboard-readme-section">
            <h4>📋 Funcionalidades Principais</h4>
            <ul>
              <li><strong>Clientes:</strong> Cadastro contratual completo com dados pessoais e documentação</li>
              <li><strong>Terrenos:</strong> Gestão de lotes com controle de disponibilidade, reserva e venda</li>
              <li><strong>Contratos:</strong> Controle de contratos de compra e venda com cálculos de financiamento</li>
              <li><strong>Boletos:</strong> Geração e gerenciamento de boletos bancários</li>
              <li><strong>CNAB:</strong> Geração de remessas e processamento de retornos bancários</li>
              <li><strong>Backup:</strong> Sistema automático de backup do banco de dados</li>
            </ul>
          </div>
          <div className="dashboard-readme-section">
            <h4>💾 Banco de Dados</h4>
            <p>O banco de dados SQLite é armazenado em:</p>
            <code>%APPDATA%\erp-anduril\database.sqlite</code>
            <p className="dashboard-readme-note">Backups automáticos são realizados periodicamente. Acesse o painel de <strong>Serviços</strong> para gerenciar.</p>
          </div>
        </div>
      </div>

      {/* Footer Section */}
      <div className="dashboard-footer">
        <p>Versão 1.0.0 - 2026 - Anduril Tecnologia</p>
        <p>Desenvolvido por <a href="https://www.anduril.com.br" target="_blank" rel="noopener noreferrer">Anduril Tecnologia</a> - Todos os direitos reservados.</p>
        <p>Contato: <a href="mailto:contato@anduril.com.br">contato@anduril.com.br</a></p> 
      </div>      
    </div>
  );
};

