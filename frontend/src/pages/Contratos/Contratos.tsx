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
import { ConfirmModal } from '../../components/ConfirmModal/ConfirmModal';
import { ContratoForm } from '../../components/ContratoForm/ContratoForm';
import { SearchBar } from '../../components/SearchBar/SearchBar';
import { Pagination } from '../../components/Pagination/Pagination';
import { exportacaoService } from '../../services/exportacao.service';
import { Contrato } from '../../types';
import { ContratoFormData } from '../../schemas/contrato.schema';
import './Contratos.css';

export const Contratos = () => {
  const { listQuery, createMutation, updateMutation, removeMutation, useFindOne } =
    useContratos();
  const { listQuery: clientesQuery } = useCadastroContratual();
  const { listQuery: terrenosQuery } = useTerrenos();
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [hasChangesCreate, setHasChangesCreate] = useState(false);
  const [hasChangesEdit, setHasChangesEdit] = useState(false);

  const contratos = listQuery.data || [];
  const clientes = clientesQuery.data || [];
  const terrenos = terrenosQuery.data || [];
  const isLoading = listQuery.isLoading;

  const filteredContratos = useSearch<Contrato>(
    contratos,
    ['numero_contrato', 'cliente_nome'],
    searchQuery,
  );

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
          setDeleteId(null);
        },
      });
    }
  };

  const handleExport = async () => {
    try {
      const blob = await exportacaoService.exportarContratos();
      const filename = `contratos_${new Date().toISOString().split('T')[0]}.xlsx`;
      exportacaoService.downloadBlob(blob, filename);
      notificationService.success('✓ Exportação concluída', 'Arquivo de contratos baixado');
    } catch (error) {
      console.error('Erro ao exportar contratos:', error);
      notificationService.error('Erro ao exportar', 'Erro ao exportar contratos. Tente novamente.');
    }
  };

  // Funções para fechar modais (chamam handleClose do Modal)
  const handleCloseCreateModal = () => {
    setIsCreateModalOpen(false);
    setHasChangesCreate(false);
  };

  const handleCloseEditModal = () => {
    setEditingId(null);
    setHasChangesEdit(false);
  };

  if (isLoading) {
    return <div className="contratos-page">Carregando...</div>;
  }

  return (
    <div className="contratos-page">
      <div className="page-header">
        <h1>Contratos</h1>
        <div className="page-header-actions">
          <button className="btn-secondary" onClick={handleExport}>
            Exportar Excel
          </button>
          <button
            className="btn-primary"
            onClick={() => setIsCreateModalOpen(true)}
          >
            Novo Contrato
          </button>
        </div>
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
              <th>Data Minuta</th>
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
                <td colSpan={9} className="empty-state">
                  {searchQuery ? 'Nenhum contrato encontrado' : 'Nenhum contrato cadastrado'}
                </td>
              </tr>
            ) : (
              paginatedItems.map((contrato) => (
                <tr key={contrato.id}>
                  <td>{contrato.id}</td>
                  <td>{contrato.numero_contrato}</td>
                  <td>{contrato.cliente_nome || '-'}</td>
                  <td>{formatDate(contrato.data_minuta)}</td>
                  <td>{formatCurrency(contrato.valor_total)}</td>
                  <td>{formatCurrency(contrato.saldo_devedor)}</td>
                  <td>
                    {contrato.quantidade_parcelas} ({contrato.prazo_nominal} restantes)
                  </td>
                  <td>
                    <span className={`status-badge status-${contrato.status}`}>
                      {contrato.status}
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
        hasChanges={hasChangesCreate}
        onRequestClose={() => {
          if (window.confirm('Você tem alterações não salvas. Deseja realmente fechar? O conteúdo será perdido.')) {
            handleCloseCreateModal();
          }
        }}
      >
        <ContratoForm
          clientes={clientes}
          terrenos={terrenos}
          onSubmit={handleCreate}
          onCancel={handleCloseCreateModal}
          isLoading={createMutation.isPending}
          onHasChangesChange={setHasChangesCreate}
        />
      </Modal>

      <Modal
        isOpen={editingId !== null}
        onClose={handleCloseEditModal}
        title="Editar Contrato"
        size="large"
        hasChanges={hasChangesEdit}
        onRequestClose={() => {
          if (window.confirm('Você tem alterações não salvas. Deseja realmente fechar? O conteúdo será perdido.')) {
            handleCloseEditModal();
          }
        }}
      >
        {isLoadingEditing ? (
          <div style={{ padding: '2rem', textAlign: 'center' }}>Carregando dados do contrato...</div>
        ) : editingContrato ? (
          <ContratoForm
            contrato={editingContrato}
            clientes={clientes}
            terrenos={terrenos}
            onSubmit={handleUpdate}
            onCancel={handleCloseEditModal}
            isLoading={updateMutation.isPending}
            onHasChangesChange={setHasChangesEdit}
          />
        ) : (
          <div style={{ padding: '2rem', textAlign: 'center' }}>
            Erro ao carregar dados do contrato. Tente novamente.
          </div>
        )}
      </Modal>

      <ConfirmModal
        isOpen={deleteId !== null}
        onClose={() => setDeleteId(null)}
        onConfirm={handleDelete}
        title="Excluir Contrato"
        message={`Tem certeza que deseja excluir o contrato "${contratos.find((c) => c.id === deleteId)?.numero_contrato}"? Esta ação não pode ser desfeita.`}
        confirmText="Excluir"
        variant="danger"
        isLoading={removeMutation.isPending}
      />
    </div>
  );
};

