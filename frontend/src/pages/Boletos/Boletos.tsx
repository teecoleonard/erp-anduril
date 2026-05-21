import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useBoletos } from '../../hooks/useBoletos';
import { useContratos } from '../../hooks/useContratos';
import { usePagination } from '../../hooks/usePagination';
import { FilterBoletoDto, Boleto } from '../../types';
import { formatCurrency, formatDate, parseCurrencyInput, reaisToCentavos } from '../../utils/formatters';
import { SearchBar } from '../../components/SearchBar/SearchBar';
import { Pagination } from '../../components/Pagination/Pagination';
import { LoadingSpinner } from '../../components/LoadingSpinner/LoadingSpinner';
import { boletosService } from '../../services/boletos.service';
import { notificationService } from '../../services/notification.service';
import { Modal } from '../../components/Modal/Modal';
import { useQueryClient } from '@tanstack/react-query';
import './Boletos.css';

export const Boletos = () => {
  const navigate = useNavigate();
  const [filters, setFilters] = useState<FilterBoletoDto>({});
  const [searchQuery, setSearchQuery] = useState('');
  const [isLiquidarModalOpen, setIsLiquidarModalOpen] = useState(false);
  const [boletoParaLiquidar, setBoletoParaLiquidar] = useState<Boleto | null>(null);
  const [dataPagamento, setDataPagamento] = useState<string>('');
  const [valorPago, setValorPago] = useState<number | null>(null);
  const [observacoes, setObservacoes] = useState<string>('');
  const [isLiquidando, setIsLiquidando] = useState(false);
  const [isCancelarModalOpen, setIsCancelarModalOpen] = useState(false);
  const [filtersCancelar, setFiltersCancelar] = useState<FilterBoletoDto>({});
  const [searchQueryCancelar, setSearchQueryCancelar] = useState('');
  const [boletosSelecionadosCancelar, setBoletosSelecionadosCancelar] = useState<Set<number>>(new Set());
  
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
    setFilters((prev) => {
      const newFilters = { ...prev };
      if (value) {
        if (key === 'contrato_id' || key === 'cliente_id') {
          newFilters[key] = Number(value) as any;
        } else {
          newFilters[key] = value as any;
        }
      } else {
        delete newFilters[key];
      }
      return newFilters;
    });
  };

  const handleFilterChangeCancelar = (key: keyof FilterBoletoDto, value: string) => {
    setFiltersCancelar((prev) => {
      const newFilters = { ...prev };
      if (value) {
        if (key === 'contrato_id' || key === 'cliente_id') {
          newFilters[key] = Number(value) as any;
        } else {
          newFilters[key] = value as any;
        }
      } else {
        delete newFilters[key];
      }
      return newFilters;
    });
  };

  const toggleBoletoSelecionado = (boletoId: number) => {
    const novoSet = new Set(boletosSelecionadosCancelar);
    if (novoSet.has(boletoId)) {
      novoSet.delete(boletoId);
    } else {
      novoSet.add(boletoId);
    }
    setBoletosSelecionadosCancelar(novoSet);
  };

  const toggleTodosBoletos = () => {
    if (boletosSelecionadosCancelar.size === filteredBoletosCancelar.length) {
      setBoletosSelecionadosCancelar(new Set());
    } else {
      setBoletosSelecionadosCancelar(new Set(filteredBoletosCancelar.map(b => b.id)));
    }
  };

  const limparSelecaoBoletos = () => {
    setBoletosSelecionadosCancelar(new Set());
  };

  /**
   * Mapeia o status do boleto para um label amigável
   */
  const getStatusLabel = (status: string): string => {
    const statusLabels: Record<string, string> = {
      'aberto': 'Aberto',
      'aberto_parcialmente': 'Aberto Parcialmente',
      'liquidado': 'Liquidado (CNAB)',
      'baixado': 'Baixado (Manual)',
      'cancelado': 'Cancelado',
      'vencido': 'Vencido',
    };
    return statusLabels[status] || status;
  };

  const { listQuery: cancelarListQuery } = useBoletos(filtersCancelar);
  const boletosCancelar = cancelarListQuery.data || [];
  
  const filteredBoletosCancelar = boletosCancelar.filter((boleto) => {
    // Excluir boletos que já estão cancelados
    if (boleto.status === 'cancelado') return false;
    
    if (!searchQueryCancelar.trim()) return true;
    const query = searchQueryCancelar.toLowerCase();
    return (
      boleto.numero_boleto.toLowerCase().includes(query) ||
      boleto.nosso_numero?.toLowerCase().includes(query) ||
      String(boleto.parcela).includes(query)
    );
  });

  const handleCancelarMultiplos = async (boletosParaCancelar: Boleto[]) => {
    if (boletosParaCancelar.length === 0) {
      notificationService.error('Nenhum boleto selecionado', 'Selecione pelo menos um boleto para cancelar');
      return;
    }

    try {
      let cancelados = 0;
      let erros = 0;

      for (const boleto of boletosParaCancelar) {
        try {
          await boletosService.update(boleto.id, {
            status: 'cancelado',
          });
          cancelados++;
        } catch (err) {
          erros++;
        }
      }

      queryClient.invalidateQueries({ queryKey: ['boletos'] });
      setIsCancelarModalOpen(false);
      setFiltersCancelar({});
      setSearchQueryCancelar('');
      limparSelecaoBoletos();

      notificationService.success(
        'Boletos cancelados com sucesso',
        `${cancelados} boleto(s) cancelado(s)${erros > 0 ? `, ${erros} erro(s)` : ''}`
      );
    } catch (errorObj: any) {
      notificationService.error('Erro ao cancelar boletos', errorObj?.message || 'Erro desconhecido');
    }
  };

  const handleOpenLiquidarModal = (boleto: Boleto) => {
    // Permitir edição do valor pago manualmente mesmo que o boleto já esteja marcado como liquidado/baixado.
    if (boleto.status === 'cancelado') {
      notificationService.error('Boleto cancelado', 'Não é possível liquidar um boleto cancelado.');
      return;
    }
    const dataInicial = new Date().toISOString().split('T')[0];
    setBoletoParaLiquidar(boleto);
    setDataPagamento(dataInicial);
    // Preencher com valor pago existente (se houver) para permitir edição
    setValorPago(boleto.valor_pago ?? null);
    setObservacoes(boleto.observacoes ?? '');
    setIsLiquidarModalOpen(true);
  };

  const handleCloseLiquidarModal = () => {
    setIsLiquidarModalOpen(false);
    setBoletoParaLiquidar(null);
    setDataPagamento('');
    setValorPago(null);
    setObservacoes('');
  };

  const handleLiquidarBoleto = async () => {
    if (!boletoParaLiquidar) return;

    try {
      setIsLiquidando(true);

      // Validar campo de valor pago
      if (valorPago === null || valorPago === undefined || valorPago <= 0) {
        notificationService.error(
          'Valor pago inválido',
          'Informe um valor maior que zero para registrar o pagamento'
        );
        setIsLiquidando(false);
        return;
      }

      // Validar se não ultrapassa o máximo
      const valorMaximo = boletoParaLiquidar.valor_parcela;
      console.log('[HANDLER] valorPago type:', typeof valorPago, 'value:', valorPago);
      console.log('[HANDLER] valorMaximo type:', typeof valorMaximo, 'value:', valorMaximo);
      
      if (valorPago > valorMaximo) {
        notificationService.warning(
          'Valor pago maior que o valor da parcela',
          `Você informou R$ ${valorPago.toFixed(2)} para um título de R$ ${valorMaximo.toFixed(2)}. O sistema aceitará o valor informado e registrará o pagamento.`
        );
        // permitir overpayment: não abortar a operação
      }

      // Converter reais para centavos para enviar ao backend
      // valor_parcela está em reais no banco, mas o DTO espera valor_pago em centavos
      const valorPagoEmCentavos = reaisToCentavos(valorPago);

      console.log(`[LIQUIDAR] Valor digitado: R$ ${valorPago.toFixed(2)}`);
      console.log(`[LIQUIDAR] Valor em centavos para backend: ${valorPagoEmCentavos}`);
      console.log(`[LIQUIDAR] Valor total do boleto: R$ ${boletoParaLiquidar.valor_parcela.toFixed(2)}`);
      console.log(`[LIQUIDAR] Observacoes: ${observacoes || '(vazio)'}`);

      const payload = {
        valor_pago: valorPagoEmCentavos,
        data_pagamento: dataPagamento || undefined,
        observacoes,
      };
      console.log('[LIQUIDAR] Payload sendo enviado ao backend:', payload);

      await boletosService.update(boletoParaLiquidar.id, payload);

      notificationService.success('Boleto liquidado com sucesso', 'O pagamento foi registrado');
      queryClient.invalidateQueries({ queryKey: ['boletos'] });
      handleCloseLiquidarModal();
    } catch (errorObj: any) {
      console.error('Erro na liquidação (obj):', errorObj);
      console.error('Erro na liquidação (response.data):', errorObj?.response?.data);
      const errorMessage = errorObj?.response?.data?.message || errorObj?.message || 'Erro ao liquidar boleto';
      notificationService.error('Erro ao liquidar boleto', errorMessage);
    } finally {
      setIsLiquidando(false);
    }
  };

  if (isLoading) {
    return (
      <div className="boletos-page">
        <LoadingSpinner message="Carregando boletos..." />
      </div>
    );
  }

  return (
    <div className="boletos-page">
      <div className="page-header">
        <h1>Boletos</h1>
        <div className="page-header-actions">
          <button className="btn-primary" onClick={() => navigate('/boletos/gerar')} data-testid="gerar-boletos-btn">
            Gerar Boletos
          </button>
          <button className="btn-danger" onClick={() => setIsCancelarModalOpen(true)}>
            Cancelar Boletos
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
            <option value="aberto_parcialmente">Aberto Parcialmente</option>
            <option value="liquidado">Liquidado (CNAB)</option>
            <option value="baixado">Baixado (Manual)</option>
            <option value="cancelado">Cancelado</option>
            <option value="vencido">Vencido</option>
          </select>
        </div>
        <div className="filter-group">
          <label>Contrato:</label>
          <select
            value={filters.contrato_id || ''}
            onChange={(e) => handleFilterChange('contrato_id', e.target.value)}
          >
            <option value="">Todos</option>
            {contratos.map((contrato) => (
              <option key={contrato.id} value={contrato.id}>
                {contrato.numero_contrato} - {contrato.cliente_nome || 'Sem nome'}
              </option>
            ))}
          </select>
        </div>
        <div className="filter-group">
          <label>Cliente:</label>
          <select
            value={filters.cliente_id || ''}
            onChange={(e) => handleFilterChange('cliente_id', e.target.value)}
          >
            <option value="">Todos</option>
            {contratos
              .filter((c, index, self) => self.findIndex((t) => t.cliente_id === c.cliente_id) === index)
              .map((contrato) => (
                <option key={contrato.cliente_id} value={contrato.cliente_id}>
                  {contrato.cliente_nome || `Cliente ${contrato.cliente_id}`}
                </option>
              ))}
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
        <div className="filter-group">
          <label>Pagamento Início:</label>
          <input
            type="date"
            value={filters.data_pagamento_inicio || ''}
            onChange={(e) => handleFilterChange('data_pagamento_inicio', e.target.value)}
          />
        </div>
        <div className="filter-group">
          <label>Pagamento Fim:</label>
          <input
            type="date"
            value={filters.data_pagamento_fim || ''}
            onChange={(e) => handleFilterChange('data_pagamento_fim', e.target.value)}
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
              <th>Cliente</th>
              <th>Nosso Número</th>
              <th>Parcela</th>
              <th>Valor</th>
              <th>Vencimento</th>
              <th>Pagamento</th>
              <th>Valor Pago</th>
              <th>Status</th>
              <th>Ações</th>
            </tr>
          </thead>
          <tbody>
            {paginatedItems.length === 0 ? (
              <tr>
                <td colSpan={11} className="empty-state">
                  Nenhum boleto encontrado
                </td>
              </tr>
            ) : (
              paginatedItems.map((boleto) => (
                <tr key={boleto.id} data-testid={`boleto-row-${boleto.id}`}>
                  <td>{boleto.id}</td>
                  <td>{boleto.numero_boleto}</td>
                  <td>{boleto.cliente_nome || '-'}</td>
                  <td>{boleto.nosso_numero || '-'}</td>
                  <td>{boleto.parcela}</td>
                  <td>{formatCurrency(boleto.valor_parcela)}</td>
                  <td>{formatDate(boleto.data_vencimento)}</td>
                  <td>{formatDate(boleto.data_pagamento)}</td>
                  <td>{boleto.valor_pago !== null && boleto.valor_pago !== undefined ? formatCurrency(boleto.valor_pago) : '-'}</td>
                  <td>
                    <span
                      className={`status-badge status-${boleto.status}`}
                      data-testid={`boleto-status-${boleto.id}`}
                    >
                      {getStatusLabel(boleto.status)}
                    </span>
                  </td>
                  <td>
                    <div className="table-actions">
                      {boleto.status !== 'cancelado' ? (
                        <button
                          className="btn-action btn-primary"
                          onClick={() => handleOpenLiquidarModal(boleto)}
                          title={boleto.valor_pago ? 'Editar valor pago' : 'Liquidar boleto'}
                          data-testid={`liquidar-boleto-${boleto.id}`}
                        >
                          {boleto.valor_pago !== null && boleto.valor_pago !== undefined ? 'Editar Valor Pago' : 'Liquidar'}
                        </button>
                      ) : (
                        <span className="text-muted">Cancelado</span>
                      )}
                    </div>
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

      {/* Modal Liquidar Boleto */}
      <Modal
        isOpen={isLiquidarModalOpen}
        onClose={handleCloseLiquidarModal}
        title="Liquidar Boleto"
        size="medium"
        onRequestClose={handleCloseLiquidarModal}
      >
        {boletoParaLiquidar && (
          <div className="liquidar-boleto-form">
            <div className="boleto-info-card">
              <h2>Informações do Boleto</h2>
              <div className="info-grid">
                <div className="info-item">
                  <label>Número do Boleto:</label>
                  <span>{boletoParaLiquidar.numero_boleto}</span>
                </div>
                <div className="info-item">
                  <label>Parcela:</label>
                  <span>{boletoParaLiquidar.parcela}</span>
                </div>
                <div className="info-item">
                  <label>Valor:</label>
                  <span className="valor-destaque">{formatCurrency(boletoParaLiquidar.valor_parcela)}</span>
                </div>
                <div className="info-item">
                  <label>Vencimento:</label>
                  <span>{formatDate(boletoParaLiquidar.data_vencimento)}</span>
                </div>
                <div className="info-item">
                  <label>Status Atual:</label>
                  <span className={`status-badge status-${boletoParaLiquidar.status}`}>
                    {getStatusLabel(boletoParaLiquidar.status)}
                  </span>
                </div>
              </div>
            </div>

            <div className="form-section">
              <label>
                <strong>Data de Pagamento <span className="required">*</span></strong>
                <input
                  type="date"
                  value={dataPagamento}
                  onChange={(e) => setDataPagamento(e.target.value)}
                  required
                  max={new Date().toISOString().split('T')[0]}
                />
                <small>Data em que o boleto foi pago</small>
              </label>
            </div>

            <div className="form-section">
              <label>
                <strong>Valor Pago <span className="required">*</span></strong>
              </label>
              <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                <span style={{ fontWeight: 'bold', fontSize: '14px' }}>R$</span>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={valorPago !== null ? valorPago : ''}
                  onChange={(e) => {
                    // Parseia o input aceitando formato português ou americano
                    const valor = parseCurrencyInput(e.target.value);
                    setValorPago(valor);
                  }}
                  required
                  style={{ flex: 1 }}
                  className="form-input"
                  placeholder="1500"
                  data-testid="liquidacao-valor-input"
                />
              </div>
              <small>Digite o valor (ex: 1500)</small>
              {boletoParaLiquidar && valorPago !== null && (
                <div style={{ marginTop: '10px', padding: '8px', backgroundColor: '#f0f8ff', borderRadius: '4px' }}>
                  <strong>Valor total do boleto:</strong> {formatCurrency(boletoParaLiquidar.valor_parcela)}<br />
                  <strong>Valor que será pago:</strong> R$ {valorPago.toFixed(2)} <br />
                  <strong>Status após pagamento:</strong>{' '}
                  {(() => {
                    console.log('[PREVIEW] valorPago:', valorPago);
                    console.log('[PREVIEW] valor_parcela:', boletoParaLiquidar.valor_parcela);
                    console.log('[PREVIEW] Comparação:', valorPago >= boletoParaLiquidar.valor_parcela);
                    
                    if (valorPago >= boletoParaLiquidar.valor_parcela) {
                      return <span style={{ color: '#6f42c1', fontWeight: 'bold' }}>✓ Baixado (Total)</span>;
                    } else if (valorPago > 0) {
                      return <span style={{ color: '#155724', fontWeight: 'bold' }}>✓ Aberto Parcialmente</span>;
                    } else {
                      return <span style={{ color: '#999' }}>Inválido</span>;
                    }
                  })()}
                </div>
              )}
            </div>

            <div className="form-section">
              <label>
                <strong>Observações</strong>
                <textarea
                  value={observacoes}
                  onChange={(e) => setObservacoes(e.target.value)}
                  placeholder=""
                  rows={4}
                  data-testid="liquidacao-observacoes-textarea"
                />
                <small>Informações adicionais sobre a liquidação (ex: forma de pagamento, referência, etc.)</small>
              </label>
            </div>

            <div className="form-actions">
              <button
                type="button"
                className="btn-cancel"
                onClick={handleCloseLiquidarModal}
                disabled={isLiquidando}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={handleLiquidarBoleto}
                disabled={isLiquidando || !dataPagamento}
                data-testid="liquidacao-confirmar-btn"
              >
                {isLiquidando ? 'Liquidando...' : 'Confirmar Liquidação'}
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Modal Cancelar Boletos */}
      <Modal
        isOpen={isCancelarModalOpen}
        onClose={() => setIsCancelarModalOpen(false)}
        title="Cancelar Boletos"
        size="large"
        onRequestClose={() => setIsCancelarModalOpen(false)}
      >
        <div className="cancelar-boletos-container">
          <h3>Filtros</h3>
          {/* Seção de Filtros */}
          <div className="filters-section">
            <div className="filter-group">
              <label>Status:</label>
              <select
                value={filtersCancelar.status || ''}
                onChange={(e) => handleFilterChangeCancelar('status', e.target.value)}
              >
                <option value="">Todos</option>
                <option value="aberto">Aberto</option>
                <option value="liquidado">Liquidado (CNAB)</option>
                <option value="baixado">Baixado (Manual)</option>
                <option value="cancelado">Cancelado</option>
                <option value="vencido">Vencido</option>
              </select>
            </div>
            <div className="filter-group">
              <label>Contrato:</label>
              <select
                value={filtersCancelar.contrato_id || ''}
                onChange={(e) => handleFilterChangeCancelar('contrato_id', e.target.value)}
              >
                <option value="">Todos</option>
                {contratos.map((contrato) => (
                  <option key={contrato.id} value={contrato.id}>
                    {contrato.numero_contrato} - {contrato.cliente_nome || 'Sem nome'}
                  </option>
                ))}
              </select>
            </div>
            <div className="filter-group">
              <label>Cliente:</label>
              <select
                value={filtersCancelar.cliente_id || ''}
                onChange={(e) => handleFilterChangeCancelar('cliente_id', e.target.value)}
              >
                <option value="">Todos</option>
                {contratos
                  .filter((c, index, self) => self.findIndex((t) => t.cliente_id === c.cliente_id) === index)
                  .map((contrato) => (
                    <option key={contrato.cliente_id} value={contrato.cliente_id}>
                      {contrato.cliente_nome || `Cliente ${contrato.cliente_id}`}
                    </option>
                  ))}
              </select>
            </div>
            <div className="filter-group">
              <label>Vencimento Início:</label>
              <input
                type="date"
                value={filtersCancelar.data_vencimento_inicio || ''}
                onChange={(e) => handleFilterChangeCancelar('data_vencimento_inicio', e.target.value)}
              />
            </div>
            <div className="filter-group">
              <label>Vencimento Fim:</label>
              <input
                type="date"
                value={filtersCancelar.data_vencimento_fim || ''}
                onChange={(e) => handleFilterChangeCancelar('data_vencimento_fim', e.target.value)}
              />
            </div>
            <button
              className="btn-secondary"
              onClick={() => {
                setFiltersCancelar({});
                setSearchQueryCancelar('');
              }}
            >
              Limpar Filtros
            </button>
          </div>

          {/* Seção de Busca */}
          <SearchBar
            placeholder="Buscar por número do boleto, nosso número ou parcela..."
            onSearch={setSearchQueryCancelar}
          />

          {/* Seção de Lista */}
          <div className="cancelar-boletos-list">
            <h3>Boletos Encontrados ({filteredBoletosCancelar.length})</h3>
            {filteredBoletosCancelar.length === 0 ? (
              <p className="empty-message">Nenhum boleto encontrado com os filtros selecionados</p>
            ) : (
              <div className="table-container">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th style={{ width: '50px' }}>
                        <input
                          type="checkbox"
                          checked={boletosSelecionadosCancelar.size === filteredBoletosCancelar.length && filteredBoletosCancelar.length > 0}
                          onChange={toggleTodosBoletos}
                          title={boletosSelecionadosCancelar.size === filteredBoletosCancelar.length ? "Desselecionar todos" : "Selecionar todos"}
                        />
                      </th>
                      <th>Número</th>
                      <th>Cliente</th>
                      <th>Parcela</th>
                      <th>Valor</th>
                      <th>Vencimento</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredBoletosCancelar.map((boleto) => (
                      <tr key={boleto.id} className={`cancelavel ${boletosSelecionadosCancelar.has(boleto.id) ? 'selecionado' : ''}`}>
                        <td style={{ width: '50px' }}>
                          <input
                            type="checkbox"
                            checked={boletosSelecionadosCancelar.has(boleto.id)}
                            onChange={() => toggleBoletoSelecionado(boleto.id)}
                          />
                        </td>
                        <td>{boleto.numero_boleto}</td>
                        <td>{boleto.cliente_nome || '-'}</td>
                        <td>{boleto.parcela}</td>
                        <td>{formatCurrency(boleto.valor_parcela)}</td>
                        <td>{formatDate(boleto.data_vencimento)}</td>
                        <td>
                          <span className={`status-badge status-${boleto.status}`}>
                            {boleto.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Seção de Ações */}
          <div className="form-actions">
            {boletosSelecionadosCancelar.size > 0 && (
              <div style={{ marginRight: 'auto' }}>
                <strong>{boletosSelecionadosCancelar.size} boleto(s) selecionado(s)</strong>
              </div>
            )}
            <button
              type="button"
              className="btn-secondary"
              onClick={() => {
                setIsCancelarModalOpen(false);
                limparSelecaoBoletos();
              }}
            >
              Fechar
            </button>
            <button
              type="button"
              className="btn-danger"
              onClick={() => {
                const boletosSelecionados = filteredBoletosCancelar.filter(b => boletosSelecionadosCancelar.has(b.id));
                handleCancelarMultiplos(boletosSelecionados);
              }}
              disabled={boletosSelecionadosCancelar.size === 0}
            >
              {`Cancelar ${boletosSelecionadosCancelar.size} Boleto(s)`}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

