import { useState } from 'react';
import { useTerrenos } from '../../hooks/useTerrenos';
import { useSearch } from '../../hooks/useSearch';
import { usePagination } from '../../hooks/usePagination';
import { notificationService } from '../../services/notification.service';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { prepareFormData } from '../../utils/data-cleaner';
import { Modal } from '../../components/Modal/Modal';
import { ConfirmModal } from '../../components/ConfirmModal/ConfirmModal';
import { TerrenoForm } from '../../components/TerrenoForm/TerrenoForm';
import { SearchBar } from '../../components/SearchBar/SearchBar';
import { Pagination } from '../../components/Pagination/Pagination';
import { LoadingSpinner } from '../../components/LoadingSpinner/LoadingSpinner';
import { Terreno } from '../../types';
import { TerrenoFormData } from '../../schemas/terreno.schema';
import './Terrenos.css';

export const Terrenos = () => {
  const { listQuery, createMutation, updateMutation, removeMutation, useFindOne } =
    useTerrenos();
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('');
  const [hasChanges, setHasChanges] = useState(false);

  const terrenos = listQuery.data || [];
  const isLoading = listQuery.isLoading;

  const filteredTerrenos = useSearch<Terreno>(
    terrenos,
    ['matricula', 'descricao'],
    searchQuery,
  ).filter((terreno) => {
    if (filterStatus && terreno.status !== filterStatus) return false;
    return true;
  });

  const { paginatedItems, currentPage, totalPages, goToPage, totalItems, itemsPerPage } =
    usePagination(filteredTerrenos, 10);

  const editingTerrenoQuery = useFindOne(editingId ?? 0);
  const editingTerreno = editingId ? (editingTerrenoQuery.data as Terreno | undefined) : undefined;
  const isLoadingEditing = editingTerrenoQuery.isLoading ?? false;

  const handleCreate = async (data: TerrenoFormData) => {
    try {
      // Limpa os dados antes de enviar (remove strings vazias, undefined, etc.)
      const cleanedData = prepareFormData(data) as any;
      
      await createMutation.mutateAsync(cleanedData);
      notificationService.success('Terreno criado com sucesso', 'O novo terreno foi registrado no sistema');
      setIsCreateModalOpen(false);
    } catch (error: any) {
      let errorMessage = 'Erro ao criar terreno. Verifique os dados e tente novamente.';
      if (error?.response?.data?.message) {
        if (Array.isArray(error.response.data.message)) {
          errorMessage = error.response.data.message.join(', ');
        } else {
          errorMessage = error.response.data.message;
        }
      } else if (error?.message) {
        errorMessage = error.message;
      }
      notificationService.error('Erro ao criar terreno', errorMessage);
      console.error('Erro ao criar terreno:', error);
    }
  };

  const handleUpdate = async (data: TerrenoFormData) => {
    if (editingId) {
      try {
        // Limpa os dados antes de enviar
        const cleanedData = prepareFormData(data) as any;
        
        await updateMutation.mutateAsync({ id: editingId, data: cleanedData });
        notificationService.success('Terreno atualizado com sucesso', 'As alterações foram salvas no sistema');
        setEditingId(null);
      } catch (error: any) {
        let errorMessage = 'Erro ao atualizar terreno. Verifique os dados e tente novamente.';
        if (error?.response?.data?.message) {
          if (Array.isArray(error.response.data.message)) {
            errorMessage = error.response.data.message.join(', ');
          } else {
            errorMessage = error.response.data.message;
          }
        } else if (error?.message) {
          errorMessage = error.message;
        }
        notificationService.error('Erro ao atualizar terreno', errorMessage);
        console.error('Erro ao atualizar terreno:', error);
      }
    }
  };

  const handleDelete = () => {
    if (deleteId) {
      removeMutation.mutate(deleteId, {
        onSuccess: () => {
          notificationService.success('Terreno removido com sucesso', 'O terreno foi excluído do sistema');
          setDeleteId(null);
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

  if (isLoading) {
    return (
      <div className="terrenos-page terrenos-loading">
        <LoadingSpinner message="Carregando terrenos..." />
      </div>
    );
  }

  return (
    <div className="terrenos-page">
      <div className="page-header">
        <h1>Terrenos</h1>
        <div className="page-header-actions">
          <button
            className="btn-primary"
            onClick={() => setIsCreateModalOpen(true)}
            data-testid="novo-terreno-btn"
          >
            Novo Terreno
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
            <option value="disponivel">Disponível</option>
            <option value="reservado">Reservado</option>
            <option value="vendido">Vendido</option>
          </select>
        </div>
        <button
          className="btn-secondary"
          onClick={() => setFilterStatus('')}
        >
          Limpar Filtros
        </button>
      </div>

      <SearchBar
        placeholder="Buscar por matrícula ou descrição..."
        onSearch={setSearchQuery}
      />

      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Matrícula</th>
              <th>Descrição</th>
              <th>Lote</th>
              <th>Quadra</th>
              <th>Área (m²)</th>
              <th>Logradouro</th>
              <th>Preço</th>
              <th>Status</th>
              <th>Criado em</th>
              <th>Ações</th>
            </tr>
          </thead>
          <tbody>
            {paginatedItems.length === 0 ? (
              <tr>
                <td colSpan={11} className="empty-state">
                  {searchQuery ? 'Nenhum terreno encontrado' : 'Nenhum terreno cadastrado'}
                </td>
              </tr>
            ) : (
              paginatedItems.map((terreno) => (
                <tr key={terreno.id} data-testid={`terreno-row-${terreno.id}`}>
                  <td>{terreno.id}</td>
                  <td>{terreno.matricula || '-'}</td>
                  <td>{terreno.descricao || '-'}</td>
                  <td>{terreno.lote || '-'}</td>
                  <td>{terreno.quadra || '-'}</td>
                  <td>{terreno.area ? `${terreno.area}m²` : '-'}</td>
                  <td>{terreno.logradouro || '-'}</td>
                  <td>{formatCurrency(terreno.preco)}</td>
                  <td>
                    <span
                      className={`status-badge status-${terreno.status}`}
                      data-testid={`terreno-status-${terreno.id}`}
                    >
                      {terreno.status}
                    </span>
                  </td>
                  <td>{formatDate(terreno.created_at)}</td>
                  <td>
                    <div className="action-buttons">
                      <button
                        className="btn-edit"
                        onClick={() => setEditingId(terreno.id)}
                      >
                        Editar
                      </button>
                      <button
                        className="btn-delete"
                        onClick={() => setDeleteId(terreno.id)}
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
        title="Novo Terreno"
        size="medium"
        onRequestClose={handleCloseCreateModal}
        hasChanges={hasChanges}
      >
        <TerrenoForm
          onSubmit={handleCreate}
          onCancel={handleCloseCreateModal}
          isLoading={createMutation.isPending}
          onHasChangesChange={setHasChanges}
        />
      </Modal>

      <Modal
        isOpen={editingId !== null}
        onClose={handleCloseEditModal}
        title="Editar Terreno"
        size="medium"
        onRequestClose={handleCloseEditModal}
        hasChanges={hasChanges}
      >
        {isLoadingEditing ? (
          <LoadingSpinner message="Carregando dados do terreno..." size="small" />
        ) : editingTerreno ? (
          <TerrenoForm
            terreno={editingTerreno}
            onSubmit={handleUpdate}
            onCancel={handleCloseEditModal}
            isLoading={updateMutation.isPending}
            onHasChangesChange={setHasChanges}
          />
        ) : (
          <div style={{ padding: '2rem', textAlign: 'center' }}>
            Erro ao carregar dados do terreno. Tente novamente.
          </div>
        )}
      </Modal>

      <ConfirmModal
        isOpen={deleteId !== null}
        onClose={() => setDeleteId(null)}
        onConfirm={handleDelete}
        title="Excluir Terreno"
        message={`Tem certeza que deseja excluir o terreno "${terrenos.find((t) => t.id === deleteId)?.matricula}"? Esta ação não pode ser desfeita.`}
        confirmText="Excluir"
        variant="danger"
        isLoading={removeMutation.isPending}
      />
    </div>
  );
};

