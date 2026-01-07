import { useState } from 'react';
import { useBoletos } from '../../hooks/useBoletos';
import { usePagination } from '../../hooks/usePagination';
import { FilterBoletoDto } from '../../types';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { SearchBar } from '../../components/SearchBar/SearchBar';
import { Pagination } from '../../components/Pagination/Pagination';
import { exportacaoService } from '../../services/exportacao.service';
import './Boletos.css';

export const Boletos = () => {
  const [filters, setFilters] = useState<FilterBoletoDto>({});
  const [searchQuery, setSearchQuery] = useState('');
  const { listQuery } = useBoletos(filters);

  const boletos = listQuery.data || [];
  const isLoading = listQuery.isLoading;

  const filteredBoletos = boletos.filter((boleto) => {
    if (!searchQuery.trim()) return true;
    const query = searchQuery.toLowerCase();
    return (
      boleto.numero_boleto.toLowerCase().includes(query) ||
      boleto.nosso_numero?.toLowerCase().includes(query) ||
      String(boleto.parcela).includes(query)
    );
  });

  const { paginatedItems, currentPage, totalPages, goToPage, totalItems, itemsPerPage } =
    usePagination(filteredBoletos, 20);

  const handleFilterChange = (key: keyof FilterBoletoDto, value: string) => {
    setFilters((prev) => ({
      ...prev,
      [key]: value || undefined,
    }));
  };

  const handleExport = async () => {
    try {
      const blob = await exportacaoService.exportarBoletos(filters);
      const filename = `boletos_${new Date().toISOString().split('T')[0]}.xlsx`;
      exportacaoService.downloadBlob(blob, filename);
    } catch (error) {
      console.error('Erro ao exportar boletos:', error);
      alert('Erro ao exportar boletos. Tente novamente.');
    }
  };

  if (isLoading) {
    return <div className="boletos-page">Carregando...</div>;
  }

  return (
    <div className="boletos-page">
      <div className="page-header">
        <h1>Boletos</h1>
        <button className="btn-secondary" onClick={handleExport}>
          Exportar Excel
        </button>
      </div>

      <div className="filters-section">
        <div className="filter-group">
          <label>Status:</label>
          <select
            value={filters.status || ''}
            onChange={(e) => handleFilterChange('status', e.target.value)}
          >
            <option value="">Todos</option>
            <option value="aberto">Aberto</option>
            <option value="liquidado">Liquidado</option>
            <option value="cancelado">Cancelado</option>
            <option value="vencido">Vencido</option>
          </select>
        </div>
        <div className="filter-group">
          <label>Vencimento Início:</label>
          <input
            type="date"
            value={filters.data_vencimento_inicio || ''}
            onChange={(e) => handleFilterChange('data_vencimento_inicio', e.target.value)}
          />
        </div>
        <div className="filter-group">
          <label>Vencimento Fim:</label>
          <input
            type="date"
            value={filters.data_vencimento_fim || ''}
            onChange={(e) => handleFilterChange('data_vencimento_fim', e.target.value)}
          />
        </div>
        <button
          className="btn-secondary"
          onClick={() => setFilters({})}
        >
          Limpar Filtros
        </button>
      </div>

      <SearchBar
        placeholder="Buscar por número do boleto, nosso número ou parcela..."
        onSearch={setSearchQuery}
      />

      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Número do Boleto</th>
              <th>Nosso Número</th>
              <th>Parcela</th>
              <th>Valor</th>
              <th>Vencimento</th>
              <th>Pagamento</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {paginatedItems.length === 0 ? (
              <tr>
                <td colSpan={8} className="empty-state">
                  Nenhum boleto encontrado
                </td>
              </tr>
            ) : (
              paginatedItems.map((boleto) => (
                <tr key={boleto.id}>
                  <td>{boleto.id}</td>
                  <td>{boleto.numero_boleto}</td>
                  <td>{boleto.nosso_numero || '-'}</td>
                  <td>{boleto.parcela}</td>
                  <td>{formatCurrency(boleto.valor_parcela)}</td>
                  <td>{formatDate(boleto.data_vencimento)}</td>
                  <td>{formatDate(boleto.data_pagamento)}</td>
                  <td>
                    <span className={`status-badge status-${boleto.status}`}>
                      {boleto.status}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          onPageChange={goToPage}
          itemsPerPage={itemsPerPage}
          totalItems={totalItems}
        />
      )}
    </div>
  );
};

