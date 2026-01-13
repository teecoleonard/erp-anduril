import { useState } from 'react';
import { useCadastroContratual } from '../../hooks/useCadastroContratual';
import { useSearch } from '../../hooks/useSearch';
import { usePagination } from '../../hooks/usePagination';
import { notificationService } from '../../services/notification.service';
import { formatDate, formatCPFCNPJ, formatPhone } from '../../utils/formatters';
import { prepareFormData } from '../../utils/data-cleaner';
import { Modal } from '../../components/Modal/Modal';
import { ConfirmModal } from '../../components/ConfirmModal/ConfirmModal';
import { ClienteForm } from '../../components/ClienteForm/ClienteForm';
import { SearchBar } from '../../components/SearchBar/SearchBar';
import { Pagination } from '../../components/Pagination/Pagination';
import { exportacaoService } from '../../services/exportacao.service';
import { CadastroContratual } from '../../types';
import { CadastroContratualFormData } from '../../schemas/cadastro-contratual.schema';
import './Clientes.css';

export const Clientes = () => {
  const { listQuery, createMutation, updateMutation, removeMutation, useFindOne } =
    useCadastroContratual();
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [hasChangesCreate, setHasChangesCreate] = useState(false);
  const [hasChangesEdit, setHasChangesEdit] = useState(false);

  const clientes = listQuery.data || [];
  const isLoading = listQuery.isLoading;

  const filteredClientes = useSearch<CadastroContratual>(
    clientes,
    ['nome_completo', 'cpf_cnpj', 'email', 'cidade'],
    searchQuery,
  );

  const { paginatedItems, currentPage, totalPages, goToPage, totalItems, itemsPerPage } =
    usePagination(filteredClientes, 10);

  const editingClienteQuery = useFindOne(editingId ?? 0);
  const editingCliente = editingId ? (editingClienteQuery.data as CadastroContratual | undefined) : undefined;
  const isLoadingEditing = editingClienteQuery.isLoading ?? false;

  const handleCreate = async (data: CadastroContratualFormData) => {
    try {
      // Limpa os dados antes de enviar (remove strings vazias, undefined, etc.)
      const cleanedData = prepareFormData(data, {
        removeMasksFrom: ['cpf_cnpj', 'cep', 'telefone', 'cpf_do_conjuge_companheiro', 'telefone_do_conjuge_companheiro'],
      }) as any;
      
      await createMutation.mutateAsync(cleanedData);
      setIsCreateModalOpen(false);
    } catch (error: any) {
      let errorMessage = 'Erro ao criar cliente. Verifique os dados e tente novamente.';
      if (error?.response?.data?.message) {
        if (Array.isArray(error.response.data.message)) {
          errorMessage = error.response.data.message.join(', ');
        } else {
          errorMessage = error.response.data.message;
        }
      } else if (error?.message) {
        errorMessage = error.message;
      }
      notificationService.error('Erro ao criar cliente', errorMessage);
      console.error('Erro ao criar cliente:', error);
    }
  };

  const handleUpdate = async (data: CadastroContratualFormData) => {
    if (editingId) {
      try {
        // Limpa os dados antes de enviar
        const cleanedData = prepareFormData(data, {
          removeMasksFrom: ['cpf_cnpj', 'cep', 'telefone', 'cpf_do_conjuge_companheiro', 'telefone_do_conjuge_companheiro'],
        }) as any;
        
        await updateMutation.mutateAsync({ id: editingId, data: cleanedData });
        setEditingId(null);
      } catch (error: any) {
        let errorMessage = 'Erro ao atualizar cliente. Verifique os dados e tente novamente.';
        if (error?.response?.data?.message) {
          if (Array.isArray(error.response.data.message)) {
            errorMessage = error.response.data.message.join(', ');
          } else {
            errorMessage = error.response.data.message;
          }
        } else if (error?.message) {
          errorMessage = error.message;
        }
        notificationService.error('Erro ao atualizar cliente', errorMessage);
        console.error('Erro ao atualizar cliente:', error);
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
      const blob = await exportacaoService.exportarClientes();
      const filename = `clientes_${new Date().toISOString().split('T')[0]}.xlsx`;
      exportacaoService.downloadBlob(blob, filename);
      notificationService.success('✓ Exportação concluída', 'Arquivo de clientes baixado');
    } catch (error) {
      console.error('Erro ao exportar clientes:', error);
      notificationService.error('Erro ao exportar', 'Erro ao exportar clientes. Tente novamente.');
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
    return <div className="clientes-page">Carregando...</div>;
  }

  return (
    <div className="clientes-page">
      <div className="page-header">
        <h1>Clientes</h1>
        <div className="page-header-actions">
          <button className="btn-secondary" onClick={handleExport}>
            Exportar Excel
          </button>
          <button
            className="btn-primary"
            onClick={() => setIsCreateModalOpen(true)}
          >
            Novo Cliente
          </button>
        </div>
      </div>

      <SearchBar
        placeholder="Buscar por nome, CPF/CNPJ, email ou cidade..."
        onSearch={setSearchQuery}
      />

      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Nome Completo</th>
              <th>CPF/CNPJ</th>
              <th>Email</th>
              <th>Telefone</th>
              <th>Cidade</th>
              <th>UF</th>
              <th>Criado em</th>
              <th>Ações</th>
            </tr>
          </thead>
          <tbody>
            {paginatedItems.length === 0 ? (
              <tr>
                <td colSpan={9} className="empty-state">
                  {searchQuery ? 'Nenhum cliente encontrado' : 'Nenhum cliente cadastrado'}
                </td>
              </tr>
            ) : (
              paginatedItems.map((cliente) => (
                <tr key={cliente.id}>
                  <td>{cliente.id}</td>
                  <td>{cliente.nome_completo}</td>
                  <td>{formatCPFCNPJ(cliente.cpf_cnpj)}</td>
                  <td>{cliente.email || '-'}</td>
                  <td>{formatPhone(cliente.telefone)}</td>
                  <td>{cliente.cidade || '-'}</td>
                  <td>{cliente.uf || '-'}</td>
                  <td>{formatDate(cliente.created_at)}</td>
                  <td>
                    <div className="action-buttons">
                      <button
                        className="btn-edit"
                        onClick={() => setEditingId(cliente.id)}
                      >
                        Editar
                      </button>
                      <button
                        className="btn-delete"
                        onClick={() => setDeleteId(cliente.id)}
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
        title="Novo Cliente"
        size="large"
        hasChanges={hasChangesCreate}
        onRequestClose={() => {
          if (window.confirm('Você tem alterações não salvas. Deseja realmente fechar? O conteúdo será perdido.')) {
            handleCloseCreateModal();
          }
        }}
      >
        <ClienteForm
          onSubmit={handleCreate}
          onCancel={handleCloseCreateModal}
          isLoading={createMutation.isPending}
          onHasChangesChange={setHasChangesCreate}
        />
      </Modal>

      <Modal
        isOpen={editingId !== null}
        onClose={handleCloseEditModal}
        title="Editar Cliente"
        size="large"
        hasChanges={hasChangesEdit}
        onRequestClose={() => {
          if (window.confirm('Você tem alterações não salvas. Deseja realmente fechar? O conteúdo será perdido.')) {
            handleCloseEditModal();
          }
        }}
      >
        {isLoadingEditing ? (
          <div style={{ padding: '2rem', textAlign: 'center' }}>Carregando dados do cliente...</div>
        ) : editingCliente ? (
          <ClienteForm
            cliente={editingCliente}
            onSubmit={handleUpdate}
            onCancel={handleCloseEditModal}
            isLoading={updateMutation.isPending}
            onHasChangesChange={setHasChangesEdit}
          />
        ) : (
          <div style={{ padding: '2rem', textAlign: 'center' }}>
            Erro ao carregar dados do cliente. Tente novamente.
          </div>
        )}
      </Modal>

      <ConfirmModal
        isOpen={deleteId !== null}
        onClose={() => setDeleteId(null)}
        onConfirm={handleDelete}
        title="Excluir Cliente"
        message={`Tem certeza que deseja excluir o cliente "${clientes.find((c) => c.id === deleteId)?.nome_completo}"? Esta ação não pode ser desfeita.`}
        confirmText="Excluir"
        variant="danger"
        isLoading={removeMutation.isPending}
      />
    </div>
  );
};

