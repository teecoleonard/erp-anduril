import { useCadastroContratual } from '../../hooks/useCadastroContratual';
import { useTerrenos } from '../../hooks/useTerrenos';
import { useContratos } from '../../hooks/useContratos';
import { useBoletos } from '../../hooks/useBoletos';
import { LoadingSpinner } from '../../components/LoadingSpinner/LoadingSpinner';
import './Dashboard.css';

export const Dashboard = () => {
  const { listQuery: clientesQuery } = useCadastroContratual();
  const { listQuery: terrenosQuery } = useTerrenos();
  const { listQuery: contratosQuery } = useContratos();
  const { listQuery: boletosQuery } = useBoletos();

  const openExternalLink = (e: React.MouseEvent<HTMLAnchorElement>, url: string) => {
    e.preventDefault();
    if (window.electron) {
      window.electron.openExternal(url);
    } else {
      window.open(url, '_blank');
    }
  };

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

  // Formatar data em português brasileiro

  const formatarDataPortugues = () => {
    const meses = [
      'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
      'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
    const hoje = new Date();
    const mes = meses[hoje.getMonth()];
    const ano = hoje.getFullYear();
    return `${mes.charAt(0).toUpperCase() + mes.slice(1)}/${ano}`;
  }

  const mesAnoAtual = formatarDataPortugues();

  // Calcular reajustes pendentes
  const calcularReajustesPendentes = () => {
    const hoje = new Date();
    const mesAtual = hoje.getMonth();
    const anoAtual = hoje.getFullYear();

    const reajustesPendentes = contratos
      .filter((contrato) => {
        if (!contrato.data_vencimento) return false;
        const dataVencimento = new Date(contrato.data_vencimento);
        const mesVencimento = dataVencimento.getMonth();
        const anoVencimento = dataVencimento.getFullYear();

        // Verificar se o contrato vence nesse mês/ano
        return mesVencimento === mesAtual && anoVencimento === anoAtual;
      })
      .length

    return reajustesPendentes;
  }

  const reajustesPendentes = calcularReajustesPendentes();

  return (
    <div className="dashboard" data-testid="dashboard-page">
      <div className="page-header">
        <div className="page-header-content">
          <h1 data-testid="dashboard-title">Dashboard</h1>
          <p>Visão geral do sistema e estatísticas gerais</p>
        </div>
      </div>

      <div className="dashboard-container">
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
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px'}}>
            {/* Lado esquerdo */}
            <div>
              <p className="dashboard-number">{contratos.length}</p>
              <p className="dashboard-subtitle">{contratosAVencer} a vencer | {contratosVencidos} vencidos</p>
            </div>
            {/* Lado direito */}
            <div className='reajuste-tag'>
              <p className='reajuste-tag-2'>REAJUSTE PENDENTE: <strong>{reajustesPendentes}</strong></p>
              <p className='reajuste-tag-3'>MÊS ATUAL:</p>
              <p className='reajuste-tag-4'>{mesAnoAtual}</p>
            </div>
          </div>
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
        <p>Desenvolvido por <a href="" onClick={(e) => openExternalLink(e, 'https://teecoleonard.github.io/anduril-docs/')}>Anduril Tecnologia</a> - Todos os direitos reservados.</p>
      </div>      
      </div>
    </div>
  );
};

