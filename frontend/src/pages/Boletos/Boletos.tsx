import { useState, useEffect } from 'react';
import { useBoletos } from '../../hooks/useBoletos';
import { useContratos } from '../../hooks/useContratos';
import { usePagination } from '../../hooks/usePagination';
import { FilterBoletoDto } from '../../types';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { SearchBar } from '../../components/SearchBar/SearchBar';
import { Pagination } from '../../components/Pagination/Pagination';
import { exportacaoService } from '../../services/exportacao.service';
import { boletosService } from '../../services/boletos.service';
import { Modal } from '../../components/Modal/Modal';
import { useQueryClient } from '@tanstack/react-query';
import './Boletos.css';

export const Boletos = () => {
  const [filters, setFilters] = useState<FilterBoletoDto>({});
  const [searchQuery, setSearchQuery] = useState('');
  const [isGerarModalOpen, setIsGerarModalOpen] = useState(false);
  const [modoGeracao, setModoGeracao] = useState<'contrato' | 'mes-ano' | 'data'>('contrato');
  const [modoSelecaoContrato, setModoSelecaoContrato] = useState<'unico' | 'multiplos'>('unico');
  const [contratoSelecionado, setContratoSelecionado] = useState<number | null>(null);
  const [contratosSelecionados, setContratosSelecionados] = useState<number[]>([]);
  const [mes, setMes] = useState<number>(new Date().getMonth() + 1);
  const [ano, setAno] = useState<number>(new Date().getFullYear());
  const [dataInicio, setDataInicio] = useState<string>('');
  const [dataFim, setDataFim] = useState<string>('');
  const [isGerando, setIsGerando] = useState(false);
  const [hasChangesGerar, setHasChangesGerar] = useState(false);
  
  const { listQuery } = useBoletos(filters);
  const { listQuery: contratosQuery } = useContratos();
  const queryClient = useQueryClient();

  const boletos = listQuery.data || [];
  const contratos = contratosQuery.data || [];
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

  const handleGerarBoletos = async () => {
    try {
      setIsGerando(true);
      let filtros: any = {};

      if (modoGeracao === 'contrato') {
        if (modoSelecaoContrato === 'unico') {
          if (contratoSelecionado) {
            filtros.contrato_id = contratoSelecionado;
          } else {
            alert('Selecione um contrato');
            setIsGerando(false);
            return;
          }
        } else {
          if (contratosSelecionados.length > 0) {
            filtros.contrato_ids = contratosSelecionados;
          } else {
            alert('Selecione pelo menos um contrato');
            setIsGerando(false);
            return;
          }
        }
      } else if (modoGeracao === 'mes-ano') {
        filtros.mes = mes;
        filtros.ano = ano;
      } else if (modoGeracao === 'data') {
        if (!dataInicio && !dataFim) {
          alert('Informe pelo menos uma data (início ou fim)');
          setIsGerando(false);
          return;
        }
        if (dataInicio) filtros.data_vencimento_inicio = dataInicio;
        if (dataFim) filtros.data_vencimento_fim = dataFim;
      }

      const resultado = await boletosService.gerarBoletosManualmente(filtros);
      alert(`Boletos gerados com sucesso! Quantidade: ${resultado.quantidadeGerados}`);
      
      // Atualizar lista de boletos
      queryClient.invalidateQueries({ queryKey: ['boletos'] });
      
      // Fechar modal e limpar campos
      setIsGerarModalOpen(false);
      setModoSelecaoContrato('unico');
      setContratoSelecionado(null);
      setContratosSelecionados([]);
      setHasChangesGerar(false);
    } catch (error: any) {
      console.error('Erro ao gerar boletos:', error);
      alert(error?.response?.data?.message || 'Erro ao gerar boletos. Tente novamente.');
    } finally {
      setIsGerando(false);
    }
  };

  const handleToggleContrato = (contratoId: number) => {
    setContratosSelecionados((prev) => {
      const newSelection = prev.includes(contratoId)
        ? prev.filter((id) => id !== contratoId)
        : [...prev, contratoId];
      return newSelection;
    });
  };

  // Sincronizar hasChangesGerar com os estados relevantes (evita stale closure)
  // Calcula automaticamente se há mudanças baseado em todos os estados do formulário
  useEffect(() => {
    let hasChanges = false;
    
    if (modoGeracao === 'contrato') {
      if (modoSelecaoContrato === 'unico') {
        hasChanges = contratoSelecionado !== null;
      } else {
        hasChanges = contratosSelecionados.length > 0;
      }
    } else if (modoGeracao === 'mes-ano') {
      // Sempre há mudanças quando modo é mes-ano (mes e ano têm valores padrão)
      hasChanges = true;
    } else if (modoGeracao === 'data') {
      // Há mudanças se pelo menos uma data foi preenchida
      hasChanges = dataInicio.trim().length > 0 || dataFim.trim().length > 0;
    }
    
    setHasChangesGerar(hasChanges);
  }, [modoGeracao, modoSelecaoContrato, contratoSelecionado, contratosSelecionados, dataInicio, dataFim]);

  // Função para fechar o modal de gerar boletos (chama handleClose do Modal)
  const handleCloseGerarModal = () => {
    setIsGerarModalOpen(false);
    setModoSelecaoContrato('unico');
    setContratoSelecionado(null);
    setContratosSelecionados([]);
    setHasChangesGerar(false);
  };

  if (isLoading) {
    return <div className="boletos-page">Carregando...</div>;
  }

  return (
    <div className="boletos-page">
      <div className="page-header">
        <h1>Boletos</h1>
        <div style={{ display: 'flex', gap: '1rem' }}>
          <button className="btn-primary" onClick={() => setIsGerarModalOpen(true)}>
            Gerar Boletos
          </button>
          <button className="btn-secondary" onClick={handleExport}>
            Exportar Excel
          </button>
        </div>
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

      {/* Modal Gerar Boletos */}
      <Modal
        isOpen={isGerarModalOpen}
        onClose={handleCloseGerarModal}
        onRequestClose={() => {
          if (hasChangesGerar && !window.confirm('Você tem alterações não salvas. Deseja realmente fechar? O conteúdo será perdido.')) {
            return;
          }
          handleCloseGerarModal();
        }}
        title="Gerar Boletos Manualmente"
        size="large"
        hasChanges={hasChangesGerar}
      >
        <div className="gerar-boletos-form">
          <div className="form-section">
            <h3>Selecione o modo de geração:</h3>
            <div className="radio-group">
              <label>
                <input
                  type="radio"
                  value="contrato"
                  checked={modoGeracao === 'contrato'}
                  onChange={(e) => {
                    setModoGeracao(e.target.value as 'contrato');
                  }}
                />
                Por Contrato(s)
              </label>
              <label>
                <input
                  type="radio"
                  value="mes-ano"
                  checked={modoGeracao === 'mes-ano'}
                  onChange={(e) => {
                    setModoGeracao(e.target.value as 'mes-ano');
                  }}
                />
                Por Mês/Ano
              </label>
              <label>
                <input
                  type="radio"
                  value="data"
                  checked={modoGeracao === 'data'}
                  onChange={(e) => {
                    setModoGeracao(e.target.value as 'data');
                  }}
                />
                Por Intervalo de Datas
              </label>
            </div>
          </div>

          {modoGeracao === 'contrato' && (
            <div className="form-section">
              <h3>Selecione o(s) contrato(s):</h3>
              <div style={{ maxHeight: '300px', overflowY: 'auto', border: '1px solid #ddd', padding: '1rem' }}>
                <div style={{ marginBottom: '1rem' }}>
                  <label>
                    <input
                      type="radio"
                      name="tipoSelecao"
                      checked={modoSelecaoContrato === 'unico'}
                      onChange={() => {
                        setModoSelecaoContrato('unico');
                        setContratoSelecionado(null);
                        setContratosSelecionados([]);
                      }}
                    />
                    Selecionar um contrato específico
                  </label>
                </div>
                {modoSelecaoContrato === 'unico' && (
                  <select
                    value={contratoSelecionado || ''}
                    onChange={(e) => {
                      setContratoSelecionado(e.target.value ? parseInt(e.target.value) : null);
                    }}
                    style={{ width: '100%', marginBottom: '1rem' }}
                  >
                    <option value="">Selecione um contrato</option>
                    {contratos
                      .filter((c) => c.status === 'ativo')
                      .map((contrato) => (
                        <option key={contrato.id} value={contrato.id}>
                          {contrato.numero_contrato} - {contrato.cliente_nome}
                        </option>
                      ))}
                  </select>
                )}

                <div style={{ marginBottom: '1rem' }}>
                  <label>
                    <input
                      type="radio"
                      name="tipoSelecao"
                      checked={modoSelecaoContrato === 'multiplos'}
                      onChange={() => {
                        setModoSelecaoContrato('multiplos');
                        setContratoSelecionado(null);
                      }}
                    />
                    Selecionar múltiplos contratos
                  </label>
                </div>
                {modoSelecaoContrato === 'multiplos' && (
                  <div>
                    {contratos
                      .filter((c) => c.status === 'ativo')
                      .map((contrato) => (
                        <label key={contrato.id} style={{ display: 'block', marginBottom: '0.5rem' }}>
                          <input
                            type="checkbox"
                            checked={contratosSelecionados.includes(contrato.id)}
                            onChange={() => handleToggleContrato(contrato.id)}
                          />
                          {contrato.numero_contrato} - {contrato.cliente_nome}
                        </label>
                      ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {modoGeracao === 'mes-ano' && (
            <div className="form-section">
              <h3>Selecione Mês e Ano:</h3>
              <div style={{ display: 'flex', gap: '1rem' }}>
                <div>
                  <label>Mês:</label>
                  <select
                    value={mes}
                    onChange={(e) => {
                      setMes(parseInt(e.target.value));
                    }}
                  >
                    {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                      <option key={m} value={m}>
                        {m.toString().padStart(2, '0')}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label>Ano:</label>
                  <input
                    type="number"
                    value={ano}
                    onChange={(e) => {
                      setAno(parseInt(e.target.value));
                    }}
                    min="2000"
                    max="2100"
                  />
                </div>
              </div>
            </div>
          )}

          {modoGeracao === 'data' && (
            <div className="form-section">
              <h3>Selecione Intervalo de Datas:</h3>
              <div style={{ display: 'flex', gap: '1rem' }}>
                <div>
                  <label>Data Início:</label>
                  <input
                    type="date"
                    value={dataInicio}
                    onChange={(e) => {
                      setDataInicio(e.target.value);
                    }}
                  />
                </div>
                <div>
                  <label>Data Fim:</label>
                  <input
                    type="date"
                    value={dataFim}
                    onChange={(e) => {
                      setDataFim(e.target.value);
                    }}
                  />
                </div>
              </div>
            </div>
          )}

          <div className="form-actions" style={{ marginTop: '2rem' }}>
            <button
              className="btn-secondary"
              onClick={handleCloseGerarModal}
              disabled={isGerando}
            >
              Cancelar
            </button>
            <button
              className="btn-primary"
              onClick={handleGerarBoletos}
              disabled={isGerando}
            >
              {isGerando ? 'Gerando...' : 'Gerar Boletos'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

