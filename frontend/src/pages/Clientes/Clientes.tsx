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
import { LoadingSpinner } from '../../components/LoadingSpinner/LoadingSpinner';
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
  const [filterCidade, setFilterCidade] = useState<string>('');
  const [filterEstado, setFilterEstado] = useState<string>('');
  const [filterEstadoCivil, setFilterEstadoCivil] = useState<string>('');
  const [hasChanges, setHasChanges] = useState(false);

  const clientes = listQuery.data || [];
  const isLoading = listQuery.isLoading;

  const filteredClientes = useSearch<CadastroContratual>(
    clientes,
    ['nome_completo', 'cpf_cnpj', 'email', 'cidade'],
    searchQuery,
  ).filter((cliente) => {
    if (filterCidade && cliente.cidade?.toLowerCase() !== filterCidade.toLowerCase()) return false;
    if (filterEstado && cliente.uf?.toUpperCase() !== filterEstado.toUpperCase()) return false;
    if (filterEstadoCivil && cliente.estado_civil?.toLowerCase() !== filterEstadoCivil.toLowerCase()) return false;
    return true;
  });

  // Obter valores únicos para os filtros
  const cidadesUnicas = Array.from(new Set(clientes.map(c => c.cidade).filter(Boolean))).sort();
  const estadosUnicos = Array.from(new Set(clientes.map(c => c.uf).filter(Boolean))).sort();
  const estadosCivisUnicos = Array.from(new Set(clientes.map(c => c.estado_civil).filter(Boolean))).sort();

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
      notificationService.success('Cliente criado com sucesso', 'O novo cliente foi registrado no sistema');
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
        console.log('\n📤 [ATUALIZAR CLIENTE]');
        console.log('ID:', editingId);
        console.log('CPF original:', data.cpf_cnpj);
        
        // Limpa os dados antes de enviar
        const cleanedData = prepareFormData(data, {
          removeMasksFrom: ['cpf_cnpj', 'cep', 'telefone', 'cpf_do_conjuge_companheiro', 'telefone_do_conjuge_companheiro'],
        }) as any;
        
        console.log('CPF após limpar máscara:', cleanedData.cpf_cnpj);
        console.log('✅ Enviando para backend...\n');
        
        await updateMutation.mutateAsync({ id: editingId, data: cleanedData });
        notificationService.success('Cliente atualizado com sucesso', 'As alterações foram salvas no sistema');
        setEditingId(null);
      } catch (error: any) {
        console.log('\n❌ [ATUALIZAR CLIENTE] ERRO');
        console.log('Erro completo:', error);
        console.log('Response:', error?.response?.data);
        console.log('Message:', error?.message, '\n');
        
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
          notificationService.success('Cliente removido com sucesso', 'O cliente foi excluído do sistema');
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
      <div className="clientes-page clientes-loading">
        <LoadingSpinner message="Carregando clientes..." />
      </div>
    );
  }

  return (
    <div className="clientes-page">
      <div className="page-header">
        <h1>Clientes</h1>
        <div className="page-header-actions">
          <button
            className="btn-primary"
            onClick={() => setIsCreateModalOpen(true)}
            data-testid="novo-cliente-btn"
          >
            Novo Cliente
          </button>
        </div>
      </div>

      <div className="filters-section">
        <div className="filter-group">
          <label>Cidade:</label>
          <select
            value={filterCidade}
            onChange={(e) => setFilterCidade(e.target.value)}
          >
            <option value="">Todas</option>
            {cidadesUnicas.map((cidade) => (
              <option key={cidade} value={cidade}>
                {cidade}
              </option>
            ))}
          </select>
        </div>
        <div className="filter-group">
          <label>Estado:</label>
          <select
            value={filterEstado}
            onChange={(e) => setFilterEstado(e.target.value)}
          >
            <option value="">Todos</option>
            {estadosUnicos.map((estado) => (
              <option key={estado} value={estado}>
                {estado}
              </option>
            ))}
          </select>
        </div>
        <div className="filter-group">
          <label>Estado Civil:</label>
          <select
            value={filterEstadoCivil}
            onChange={(e) => setFilterEstadoCivil(e.target.value)}
          >
            <option value="">Todos</option>
            {estadosCivisUnicos.map((estadoCivil) => (
              <option key={estadoCivil} value={estadoCivil}>
                {estadoCivil}
              </option>
            ))}
          </select>
        </div>
        <button
          className="btn-secondary"
          onClick={() => {
            setFilterCidade('');
            setFilterEstado('');
            setFilterEstadoCivil('');
          }}
        >
          Limpar Filtros
        </button>
      </div>

      <SearchBar
        placeholder="Buscar clientes por nome, CPF/CNPJ, email ou cidade..."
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
                <tr key={cliente.id} data-testid={`cliente-row-${cliente.id}`}>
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
                        data-testid={`cliente-editar-${cliente.id}`}
                      >
                        Editar
                      </button>
                      <button
                        className="btn-delete"
                        onClick={() => setDeleteId(cliente.id)}
                        disabled={removeMutation.isPending}
                        data-testid={`cliente-excluir-${cliente.id}`}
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
        onRequestClose={handleCloseCreateModal}
        hasChanges={hasChanges}
      >
        <ClienteForm
          onSubmit={handleCreate}
          onCancel={handleCloseCreateModal}
          isLoading={createMutation.isPending}
          onHasChangesChange={setHasChanges}
        />
      </Modal>

      <Modal
        isOpen={editingId !== null}
        onClose={handleCloseEditModal}
        title="Editar Cliente"
        size="large"
        onRequestClose={handleCloseEditModal}
        hasChanges={hasChanges}
      >
        {isLoadingEditing ? (
          <LoadingSpinner message="Carregando dados do cliente..." size="small" />
        ) : editingCliente ? (
          <ClienteForm
            cliente={editingCliente}
            onSubmit={handleUpdate}
            onCancel={handleCloseEditModal}
            isLoading={updateMutation.isPending}
            onHasChangesChange={setHasChanges}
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

