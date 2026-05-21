import { useState } from 'react';
import { useContratos } from '../../hooks/useContratos';
import { useCadastroContratual } from '../../hooks/useCadastroContratual';
import { useTerrenos } from '../../hooks/useTerrenos';
import { useSearch } from '../../hooks/useSearch';
import { usePagination } from '../../hooks/usePagination';
import { notificationService } from '../../services/notification.service';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { prepareFormData } from '../../utils/data-cleaner';
import { Modal } from '../../components/Modal/Modal';
import { ContratoForm } from '../../components/ContratoForm/ContratoForm';
import { SearchBar } from '../../components/SearchBar/SearchBar';
import { Pagination } from '../../components/Pagination/Pagination';
import { LoadingSpinner } from '../../components/LoadingSpinner/LoadingSpinner';
import { Contrato } from '../../types';
import { ContratoFormData } from '../../schemas/contrato.schema';
import './Contratos.css';

export const Contratos = () => {
  const { listQuery, createMutation, updateMutation, removeMutation, reajusteMutation, ajusteManualMutation, useFindOne } =
    useContratos();
  const { listQuery: clientesQuery } = useCadastroContratual();
  const { listQuery: terrenosQuery } = useTerrenos();
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [reajusteId, setReajusteId] = useState<number | null>(null);
  const [reajusteIndice, setReajusteIndice] = useState<number>(0);
  const [ajusteManualId, setAjusteManualId] = useState<number | null>(null);
  const [ajusteManualData, setAjusteManualData] = useState<string>('');
  const [ajusteManualDataOriginal, setAjusteManualDataOriginal] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('');
  const [filterCliente, setFilterCliente] = useState<number | null>(null);
  const [filterTerreno, setFilterTerreno] = useState<number | null>(null);
  const [hasChanges, setHasChanges] = useState(false);

  const contratos = listQuery.data || [];
  const clientes = clientesQuery.data || [];
  const terrenos = terrenosQuery.data || [];
  const isLoading = listQuery.isLoading;

  const filteredContratos = useSearch<Contrato>(
    contratos,
    ['numero_contrato', 'cliente_nome'],
    searchQuery,
  ).filter((contrato) => {
    if (filterStatus && contrato.status !== filterStatus) return false;
    if (filterCliente && contrato.cliente_id !== filterCliente) return false;
    if (filterTerreno && contrato.terreno_id !== filterTerreno) return false;
    return true;
  });

  const { paginatedItems, currentPage, totalPages, goToPage, totalItems, itemsPerPage } =
    usePagination(filteredContratos, 10);

  const editingContratoQuery = useFindOne(editingId ?? 0);
  const editingContrato = editingId ? (editingContratoQuery.data as Contrato | undefined) : undefined;
  const isLoadingEditing = editingContratoQuery.isLoading ?? false;

  const handleCreate = async (data: ContratoFormData) => {
    try {
      // Limpa os dados antes de enviar (remove strings vazias, undefined, etc.)
      const cleanedData = prepareFormData(data) as any;
      
      await createMutation.mutateAsync(cleanedData);
      notificationService.success('Contrato criado com sucesso', 'O novo contrato foi registrado no sistema');
      setIsCreateModalOpen(false);
    } catch (error: any) {
      let errorMessage = 'Erro ao criar contrato. Verifique os dados e tente novamente.';
      if (error?.response?.data?.message) {
        if (Array.isArray(error.response.data.message)) {
          errorMessage = error.response.data.message.join(', ');
        } else {
          errorMessage = error.response.data.message;
        }
      } else if (error?.message) {
        errorMessage = error.message;
      }
      notificationService.error('Erro ao criar contrato', errorMessage);
      console.error('Erro ao criar contrato:', error);
    }
  };

  const handleUpdate = async (data: ContratoFormData) => {
    if (editingId) {
      try {
        // Limpa os dados antes de enviar
        const cleanedData = prepareFormData(data) as any;
        
        await updateMutation.mutateAsync({ id: editingId, data: cleanedData });
        notificationService.success('Contrato atualizado com sucesso', 'As alterações foram salvas no sistema');
        setEditingId(null);
      } catch (error: any) {
        let errorMessage = 'Erro ao atualizar contrato. Verifique os dados e tente novamente.';
        if (error?.response?.data?.message) {
          if (Array.isArray(error.response.data.message)) {
            errorMessage = error.response.data.message.join(', ');
          } else {
            errorMessage = error.response.data.message;
          }
        } else if (error?.message) {
          errorMessage = error.message;
        }
        notificationService.error('Erro ao atualizar contrato', errorMessage);
        console.error('Erro ao atualizar contrato:', error);
      }
    }
  };

  const handleDelete = () => {
    if (deleteId) {
      removeMutation.mutate(deleteId, {
        onSuccess: () => {
          notificationService.success('Contrato removido com sucesso', 'O contrato foi excluído do sistema');
          setDeleteId(null);
        },
        onError: (error: any) => {
          const statusCode = error?.response?.status;
          const message = error?.response?.data?.message;
          
          if (statusCode === 409) {
            notificationService.error('Não é possível excluir este contrato', message || 'Este contrato possui boletos que não podem ser removidos');
          } else {
            notificationService.error('Erro ao excluir contrato', message || 'Ocorreu um erro ao tentar excluir o contrato');
          }
        },
      });
    }
  };

  const handleReajuste = () => {
    if (reajusteId) {
      const contratoReajuste = contratos.find((contrato) => contrato.id === reajusteId);
      const dataDoReajuste = contratoReajuste?.data_vencimento || new Date().toISOString().split('T')[0];

      console.log(`\n🔄 [CONTRATOS PAGE] Iniciando aplicação de reajuste`);
      console.log(`[CONTRATOS PAGE] ID do contrato: ${reajusteId}`);
      console.log(`[CONTRATOS PAGE] Índice de reajuste: ${reajusteIndice}%`);
      
      reajusteMutation.mutate({ 
        id: reajusteId, 
        data: { 
          indice_de_reajuste: reajusteIndice,
          data_do_reajuste: dataDoReajuste
        } 
      }, {
        onSuccess: (data) => {
          console.log(`✅ [CONTRATOS PAGE] Reajuste aplicado com sucesso!`);
          console.log(`[CONTRATOS PAGE] Contrato atualizado:`, {
            id: data.id,
            numero_contrato: data.numero_contrato,
            saldo_devedor: data.saldo_devedor,
            indice_de_reajuste: data.indice_de_reajuste,
            data_do_ultimo_reajuste: data.data_do_ultimo_reajuste,
          });
          setReajusteId(null);
          setReajusteIndice(0);
          notificationService.success('Reajuste aplicado com sucesso!');
        },
        onError: (error: any) => {
          console.error(`❌ [CONTRATOS PAGE] Erro ao aplicar reajuste:`, error);
          const errorMsg = error?.response?.data?.message || error?.message || 'Erro desconhecido';
          notificationService.error('Erro ao aplicar reajuste', errorMsg);
        },
      });
    }
  };

  // ✨ NOVO: Função para aplicar ajuste manual
  const handleAjusteManual = () => {
    if (ajusteManualId) {
      console.log(`\n🔧 [CONTRATOS PAGE] Iniciando ajuste manual`);
      console.log(`[CONTRATOS PAGE] ID do contrato: ${ajusteManualId}`);
      console.log(`[CONTRATOS PAGE] Nova data: ${ajusteManualData}`);
      
      ajusteManualMutation.mutate({ 
        id: ajusteManualId, 
        data: { 
          data_vencimento: ajusteManualData
        } 
      }, {
        onSuccess: (data) => {
          console.log(`✅ [CONTRATOS PAGE] Ajuste manual aplicado com sucesso!`);
          console.log(`[CONTRATOS PAGE] Contrato atualizado:`, {
            id: data.id,
            numero_contrato: data.numero_contrato,
            data_vencimento: data.data_vencimento,
          });
          setAjusteManualId(null);
          setAjusteManualData('');
          setAjusteManualDataOriginal('');
          notificationService.success('Ajuste manual aplicado com sucesso!');
        },
        onError: (error: any) => {
          console.error(`❌ [CONTRATOS PAGE] Erro ao aplicar ajuste manual:`, error);
          const errorMsg = error?.response?.data?.message || error?.message || 'Erro desconhecido';
          notificationService.error('Erro ao aplicar ajuste manual', errorMsg);
        },
      });
    }
  };


  // Funções para fechar modais (chamam handleClose do Modal)
  const handleCloseCreateModal = () => {
    setIsCreateModalOpen(false);
    setHasChanges(false);
  };

  const handleCloseEditModal = () => {
    setEditingId(null);
    setHasChanges(false);
  };

  // ✨ NOVO: Função para verificar se está dentro do mês de vencimento
  const estaDentroDoMesVencimento = (dataVencimento: string | undefined): boolean => {
    if (!dataVencimento) return false;
    
    const hoje = new Date();
    const proximoMes = new Date(hoje);
    proximoMes.setMonth(proximoMes.getMonth() + 1);
    
    const dataVenc = new Date(dataVencimento);
    const mesVenc = dataVenc.getMonth();
    const anoVenc = dataVenc.getFullYear();
    const mesAtual = hoje.getMonth();
    const anoAtual = hoje.getFullYear();
    const mesProx = proximoMes.getMonth();
    const anoProx = proximoMes.getFullYear();
    
    return (mesVenc === mesAtual && anoVenc === anoAtual) ||
           (mesVenc === mesProx && anoVenc === anoProx);
  };

  // ✨ NOVO: Função para calcular parcelas restantes
  const getParcelasInfo = (contrato: Contrato) => {
    const total = contrato.quantidade_parcelas || 0;
    const liquidadas = contrato.parcelas_liquidadas || 0;
    const restantes = total - liquidadas;
    return { total, liquidadas, restantes };
  };

  // ✨ NOVO: Função para formatar data sem conversão de timezone
  const formatarDataSemTimezone = (dateString: string): string => {
    if (!dateString) return '';
    const [ano, mes, dia] = dateString.split('-');
    return `${dia}/${mes}/${ano}`;
  };

  if (isLoading) {
    return (
      <div className="contratos-page contratos-loading">
        <LoadingSpinner message="Carregando contratos..." />
      </div>
    );
  }

  return (
    <div className="contratos-page">
      <div className="page-header">
        <h1>Contratos</h1>
        <div className="page-header-actions">
          <button
            className="btn-primary"
            onClick={() => setIsCreateModalOpen(true)}
            data-testid="novo-contrato-btn"
          >
            Novo Contrato
          </button>
        </div>
      </div>

      <div className="filters-section">
        <div className="filter-group">
          <label>Status:</label>
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
          >
            <option value="">Todos</option>
            <option value="ativo">Ativo</option>
            <option value="a_vencer">A Vencer</option>
            <option value="vencido">Vencido</option>
            <option value="inativo">Inativo</option>
            <option value="cancelado">Cancelado</option>
            <option value="finalizado">Finalizado</option>
            <option value="inadimplente">Inadimplente</option>
          </select>
        </div>
        <div className="filter-group">
          <label>Cliente:</label>
          <select
            value={filterCliente || ''}
            onChange={(e) => setFilterCliente(e.target.value ? Number(e.target.value) : null)}
          >
            <option value="">Todos</option>
            {clientes.map((cliente) => (
              <option key={cliente.id} value={cliente.id}>
                {cliente.nome_completo}
              </option>
            ))}
          </select>
        </div>
        <div className="filter-group">
          <label>Terreno:</label>
          <select
            value={filterTerreno || ''}
            onChange={(e) => setFilterTerreno(e.target.value ? Number(e.target.value) : null)}
          >
            <option value="">Todos</option>
            {terrenos.map((terreno) => (
              <option key={terreno.id} value={terreno.id}>
                {terreno.matricula} - {terreno.descricao || 'Sem descrição'}
              </option>
            ))}
          </select>
        </div>
        <button
          className="btn-secondary"
          onClick={() => {
            setFilterStatus('');
            setFilterCliente(null);
            setFilterTerreno(null);
          }}
        >
          Limpar Filtros
        </button>
      </div>

      <SearchBar
        placeholder="Buscar por número do contrato ou nome do cliente..."
        onSearch={setSearchQuery}
      />

      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Número</th>
              <th>Cliente</th>
              <th>Data Assinatura</th>
              <th>Valor Entrada</th>
              <th>Vencimento</th>
              <th>Valor Total</th>
              <th>Saldo Devedor</th>
              <th>Parcelas</th>
              <th>Status</th>
              <th>Ações</th>
            </tr>
          </thead>
          <tbody>
            {paginatedItems.length === 0 ? (
              <tr>
                <td colSpan={11} className="empty-state">
                  {searchQuery ? 'Nenhum contrato encontrado' : 'Nenhum contrato cadastrado'}
                </td>
              </tr>
            ) : (
              paginatedItems.map((contrato) => (
                <tr key={contrato.id} data-testid={`contrato-row-${contrato.id}`}>
                  <td>{contrato.id}</td>
                  <td>{contrato.numero_contrato}</td>
                  <td>{contrato.cliente_nome || '-'}</td>
                  <td>{formatDate(contrato.data_assinatura)}</td>
                  <td>{formatCurrency(contrato.valor_entrada || 0)}</td>
                  <td>{formatDate(contrato.data_vencimento)}</td>
                  <td>{formatCurrency(contrato.valor_total)}</td>
                  <td>{formatCurrency(contrato.saldo_devedor)}</td>
                  <td>
                    {(() => {
                      const { total, restantes } = getParcelasInfo(contrato);
                      return `${total} / ${restantes}`;
                    })()}
                  </td>
                  <td>
                    <span
                      className={`status-badge contrato-status status-${contrato.status}`}
                      data-testid={`contrato-status-${contrato.id}`}
                    >
                      {contrato.status.replace('_', ' ').toUpperCase()}
                    </span>
                  </td>
                  <td>
                    <div className="action-buttons">
                      <button
                        className="btn-edit"
                        onClick={() => setEditingId(contrato.id)}
                      >
                        Editar
                      </button>
                      <button
                        className="btn-delete"
                        onClick={() => setDeleteId(contrato.id)}
                        disabled={removeMutation.isPending}
                      >
                        Excluir
                      </button>
                      <>
                        {!contrato.contrato_especial && (
                          <button
                            className="btn-reajustar"
                            onClick={() => setReajusteId(contrato.id)}
                            title="Reajustar contrato"
                            data-testid={`contrato-reajustar-${contrato.id}`}
                          >
                            Reajustar
                          </button>
                        )}
                        {!!contrato.contrato_especial && estaDentroDoMesVencimento(contrato.data_vencimento) && (
                          <button
                            className="btn-reajustar"
                            onClick={() => {
                              setAjusteManualId(contrato.id);
                              setAjusteManualData(contrato.data_vencimento || '');
                              setAjusteManualDataOriginal(contrato.data_vencimento || '');
                            }}
                            title="Ajuste manual da data de vencimento"
                          >
                            Ajuste
                          </button>
                        )}
                      </>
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

      <Modal
        isOpen={isCreateModalOpen}
        onClose={handleCloseCreateModal}
        title="Novo Contrato"
        size="large"
        onRequestClose={handleCloseCreateModal}
        hasChanges={hasChanges}
      >
        <ContratoForm
          clientes={clientes}
          terrenos={terrenos}
          onSubmit={handleCreate}
          onCancel={handleCloseCreateModal}
          isLoading={createMutation.isPending}
          onHasChangesChange={setHasChanges}
        />
      </Modal>

      <Modal
        isOpen={editingId !== null}
        onClose={handleCloseEditModal}
        title="Editar Contrato"
        size="large"
        onRequestClose={handleCloseEditModal}
        hasChanges={hasChanges}
      >
        {isLoadingEditing ? (
          <LoadingSpinner message="Carregando dados do contrato..." size="small" />
        ) : editingContrato ? (
          <ContratoForm
            contrato={editingContrato}
            clientes={clientes}
            terrenos={terrenos}
            onSubmit={handleUpdate}
            onCancel={handleCloseEditModal}
            isLoading={updateMutation.isPending}
            onHasChangesChange={setHasChanges}
          />
        ) : (
          <div style={{ padding: '2rem', textAlign: 'center' }}>
            Erro ao carregar dados do contrato. Tente novamente.
          </div>
        )}
      </Modal>

      <Modal
        isOpen={deleteId !== null}
        onClose={() => setDeleteId(null)}
        title="Excluir Contrato"
        size="small"
        onRequestClose={() => setDeleteId(null)}
      >
        <div style={{ padding: '0.5rem' }}>
          <p style={{ marginBottom: '1.5rem', fontFamily: 'Roboto, sans-serif' }}>
            Tem certeza que deseja excluir o contrato "{contratos.find((c) => c.id === deleteId)?.numero_contrato}"? Esta ação não pode ser desfeita.
          </p>
          <div style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end' }}>
            <button
              className="btn-cancel"
              onClick={() => setDeleteId(null)}
              disabled={removeMutation.isPending}
            >
              Cancelar
            </button>
            <button
              className="btn-delete"
              onClick={handleDelete}
              disabled={removeMutation.isPending}
            >
              {removeMutation.isPending ? 'Excluindo...' : 'Excluir'}
            </button>
          </div>
        </div>
      </Modal>

      <Modal
        isOpen={reajusteId !== null}
        onClose={() => setReajusteId(null)}
        title="Reajustar Contrato"
        size="medium"
        onRequestClose={() => setReajusteId(null)}
        hasChanges={false}
      >
        <div style={{ padding: '1.5rem' }}>
          <div style={{ marginBottom: '1.5rem' }}>
            <label style={{ display: 'block', marginBottom: '0.7rem', fontWeight: 'bold' }}>
              Índice de Reajuste (%)
            </label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={reajusteIndice}
              onChange={(e) => setReajusteIndice(Number(e.target.value))}
              style={{
                width: '100%',
                padding: '0.5rem',
                border: '1px solid #ddd',
                borderRadius: '4px',
                fontSize: '1rem'
              }}
              placeholder="Digite o índice de reajuste"
            />
          </div>

          {/* Tabela comparativa */}
          {reajusteId && reajusteIndice > 0 && contratos.find(c => c.id === reajusteId) && (
            <div style={{ marginBottom: '0.5rem', overflow: 'x' }}>
              <p style={{ marginBottom: '0.75rem', fontSize: '0.7rem', color: '#6c757d', fontWeight: 'bold' }}>
                COMPARAÇÃO DE VALORES
              </p>
              <table className="reajuste-modal-comparison-table">
                <thead>
                  <tr>
                    <th>Descrição</th>
                    <th style={{ textAlign: 'right' }}>Valor Atual</th>
                    <th style={{ textAlign: 'right' }}>Novo Valor</th>
                  </tr>
                </thead>
                <tbody>
                  {/* Linha: Valor Parcela */}
                  {(() => {
                    const contrato = contratos.find(c => c.id === reajusteId);
                    if (!contrato) return null;
                    
                    const valorAtual = contrato.valor_parcela || 0;
                    const novoValor = Math.round((valorAtual * (1 + reajusteIndice / 100)) * 100) / 100;
                    
                    return (
                      <tr>
                        <td>
                          Valor Parcela (próximos boletos)
                        </td>
                        <td style={{ textAlign: 'right', fontWeight: 'bold', color: '#212529' }}>
                          R$ {valorAtual.toFixed(2)}
                        </td>
                        <td style={{ textAlign: 'right', fontWeight: 'bold', color: '#28a745' }}>
                          R$ {novoValor.toFixed(2)}
                        </td>
                      </tr>
                    );
                  })()}
                  
                  {/* Linha: Diferença */}
                  {(() => {
                    const contrato = contratos.find(c => c.id === reajusteId);
                    if (!contrato) return null;
                    
                    const valorAtual = contrato.valor_parcela || 0;
                    const novoValor = Math.round((valorAtual * (1 + reajusteIndice / 100)) * 100) / 100;
                    const diferenca = novoValor - valorAtual;
                    const percentualDiferenca = ((diferenca / valorAtual) * 100).toFixed(2);
                    
                    return (
                      <tr style={{ backgroundColor: '#f8f9fa' }}>
                        <td style={{ color: '#495057', fontWeight: 'bold' }}>
                          Aumento por Parcela
                        </td>
                        <td style={{ textAlign: 'right', color: '#6c757d' }}>
                          —
                        </td>
                        <td style={{ textAlign: 'right', fontWeight: 'bold', color: '#dc3545' }}>
                          +R$ {diferenca.toFixed(2)} ({percentualDiferenca}%)
                        </td>
                      </tr>
                    );
                  })()}
                </tbody>
              </table>
              
              {/* Aviso informativo */}
              <div className="reajuste-modal-info-box">
                <p>
                  <strong>Informação:</strong> Boletos já criados NÃO serão alterados. Este reajuste afeta apenas os próximos boletos a serem gerados.
                </p>
              </div>
            </div>
          )}

          <div style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end' }}>
            <button
              className="btn-secondary"
              onClick={() => setReajusteId(null)}
              disabled={reajusteMutation.isPending}
            >
              Cancelar
            </button>
            <button
              className="btn-reajustar"
              onClick={handleReajuste}
              disabled={reajusteMutation.isPending || reajusteIndice === 0}
            >
              {reajusteMutation.isPending ? 'Aplicando...' : 'Aplicar Reajuste'}
            </button>
          </div>
        </div>
      </Modal>

      {/* ✨ NOVO: Modal para ajuste manual */}
      <Modal
        isOpen={ajusteManualId !== null}
        onClose={() => {
          setAjusteManualId(null);
          setAjusteManualData('');
          setAjusteManualDataOriginal('');
        }}
        title="Ajuste Manual da Data de Vencimento"
        size="medium"
        onRequestClose={() => {
          setAjusteManualId(null);
          setAjusteManualData('');
          setAjusteManualDataOriginal('');
        }}
        hasChanges={false}
      >
        <div style={{ padding: '1.5rem' }}>
          <div style={{ marginBottom: '1.5rem', padding: '1rem', backgroundColor: '#e7f3ff', borderLeft: '4px solid #0066cc', borderRadius: '4px' }}>
            <p style={{ margin: 0, fontSize: '0.9rem', color: '#004399' }}>
              <strong>Contrato Especial (sem reajuste):</strong> Permite ajuste manual da data de vencimento apenas durante o mês de vencimento.
            </p>
          </div>

          {ajusteManualDataOriginal && (
            <div style={{ marginBottom: '1.5rem', padding: '1rem', backgroundColor: '#f0f5ff', borderRadius: '6px' }}>
              <p style={{ margin: '0 0 0.5rem 0', fontSize: '0.85rem', color: '#495057' }}>
                Data atual de vencimento: <strong>{formatarDataSemTimezone(ajusteManualDataOriginal)}</strong>
              </p>
              <p style={{ margin: '0.5rem 0 0 0', fontSize: '0.85rem', color: '#6c757d' }}>
                Data sugerida (boas práticas): <strong>{(() => {
                  const [ano, mes, dia] = ajusteManualDataOriginal.split('-');
                  const novaData = new Date(parseInt(ano), parseInt(mes) - 1, parseInt(dia));
                  novaData.setFullYear(novaData.getFullYear() + 1);
                  return `${String(novaData.getDate()).padStart(2, '0')}/${String(novaData.getMonth() + 1).padStart(2, '0')}/${novaData.getFullYear()}`;
                })()}</strong>
              </p>
            </div>
          )}

          <div style={{ marginBottom: '1.5rem' }}>
            <label style={{ display: 'block', marginBottom: '0.7rem', fontWeight: 'bold' }}>
              Nova Data de Vencimento
            </label>
            <input
              type="date"
              value={ajusteManualData}
              onChange={(e) => setAjusteManualData(e.target.value)}
              style={{
                width: '100%',
                padding: '0.5rem',
                border: '1px solid #ddd',
                borderRadius: '4px',
                fontSize: '1rem'
              }}
            />
          </div>

          <div style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end' }}>
            <button
              className="btn-secondary"
              onClick={() => {
                setAjusteManualId(null);
                setAjusteManualData('');
                setAjusteManualDataOriginal('');
              }}
              disabled={ajusteManualMutation.isPending}
            >
              Cancelar
            </button>
            <button
              className="btn-reajustar"
              onClick={handleAjusteManual}
              disabled={ajusteManualMutation.isPending || !ajusteManualData}
            >
              {ajusteManualMutation.isPending ? 'Atualizando...' : 'Atualizar Data'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
