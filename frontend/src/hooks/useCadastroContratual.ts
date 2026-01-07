import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  cadastroContratualService,
} from '../services/cadastro-contratual.service';
import {
  CreateCadastroContratualDto,
  UpdateCadastroContratualDto,
} from '../types';

const QUERY_KEYS = {
  all: ['cadastro-contratual'] as const,
  lists: () => [...QUERY_KEYS.all, 'list'] as const,
  list: (filters?: any) => [...QUERY_KEYS.lists(), filters] as const,
  details: () => [...QUERY_KEYS.all, 'detail'] as const,
  detail: (id: number) => [...QUERY_KEYS.details(), id] as const,
};

export const useCadastroContratual = () => {
  const queryClient = useQueryClient();

  // Listar todos
  const listQuery = useQuery({
    queryKey: QUERY_KEYS.lists(),
    queryFn: () => cadastroContratualService.findAll(),
  });

  // Buscar por ID
  const useFindOne = (id: number) => {
    return useQuery({
      queryKey: QUERY_KEYS.detail(id),
      queryFn: () => cadastroContratualService.findOne(id),
      enabled: !!id,
    });
  };

  // Criar
  const createMutation = useMutation({
    mutationFn: (data: CreateCadastroContratualDto) =>
      cadastroContratualService.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.lists() });
    },
  });

  // Atualizar
  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: UpdateCadastroContratualDto }) =>
      cadastroContratualService.update(id, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.lists() });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.detail(variables.id) });
    },
  });

  // Excluir
  const removeMutation = useMutation({
    mutationFn: (id: number) => cadastroContratualService.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.lists() });
    },
  });

  return {
    listQuery,
    useFindOne,
    createMutation,
    updateMutation,
    removeMutation,
  };
};

