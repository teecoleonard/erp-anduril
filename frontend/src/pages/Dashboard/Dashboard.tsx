import { useNavigate } from 'react-router-dom';
import { useCadastroContratual } from '../../hooks/useCadastroContratual';
import { useTerrenos } from '../../hooks/useTerrenos';
import { useContratos } from '../../hooks/useContratos';
import { useBoletos } from '../../hooks/useBoletos';
import { notificationService } from '../../services/notification.service';
import { exportacaoService } from '../../services/exportacao.service';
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
      <div className="dashboard">
        <h1>Dashboard</h1>
        <p>Carregando...</p>
      </div>
    );
  }

  const clientes = clientesQuery.data || [];
  const terrenos = terrenosQuery.data || [];
  const contratos = contratosQuery.data || [];
  const boletos = boletosQuery.data || [];

  const terrenosDisponiveis = terrenos.filter((t) => t.status === 'disponivel').length;
  const boletosAbertos = boletos.filter((b) => b.status === 'aberto').length;
  const boletosLiquidados = boletos.filter((b) => b.status === 'liquidado').length;

  const handleExportCompleto = async () => {
    try {
      const blob = await exportacaoService.exportarRelatorioCompleto();
      const filename = `relatorio_completo_${new Date().toISOString().split('T')[0]}.xlsx`;
      exportacaoService.downloadBlob(blob, filename);
      notificationService.success('✓ Exportação concluída', 'Relatório completo foi baixado');
    } catch (error) {
      console.error('Erro ao exportar relatório completo:', error);
      notificationService.error('Erro ao exportar', 'Erro ao exportar relatório completo. Tente novamente.');
    }
  };

  return (
    <div className="dashboard">
      <div className="dashboard-header">
        <h1>Dashboard</h1>
        <div className="dashboard-header-actions">
          <button className="btn-danger" onClick={() => navigate('/empresa')}>
            Dados da Empresa
          </button>
          <button className="btn-secondary" onClick={handleExportCompleto}>
            Exportar Relatório Completo
          </button>
        </div>
      </div>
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
        </div>
        <div className="dashboard-card">
          <h3>Boletos Abertos</h3>
          <p className="dashboard-number">{boletosAbertos}</p>
          <p className="dashboard-subtitle">{boletosLiquidados} liquidados</p>
        </div>
      </div>
    </div>
  );
};

