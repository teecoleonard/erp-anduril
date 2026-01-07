import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { terrenosService } from '../services/terrenos.service';
import { CreateTerrenoDto, UpdateTerrenoDto } from '../types';

const QUERY_KEYS = {
  all: ['terrenos'] as const,
  lists: () => [...QUERY_KEYS.all, 'list'] as const,
  details: () => [...QUERY_KEYS.all, 'detail'] as const,
  detail: (id: number) => [...QUERY_KEYS.details(), id] as const,
};

export const useTerrenos = () => {
  const queryClient = useQueryClient();

  // Listar todos
  const listQuery = useQuery({
    queryKey: QUERY_KEYS.lists(),
    queryFn: () => terrenosService.findAll(),
  });

  // Buscar por ID
  const useFindOne = (id: number) => {
    return useQuery({
      queryKey: QUERY_KEYS.detail(id),
      queryFn: () => terrenosService.findOne(id),
      enabled: !!id,
    });
  };

  // Criar
  const createMutation = useMutation({
    mutationFn: (data: CreateTerrenoDto) => terrenosService.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.lists() });
    },
  });

  // Atualizar
  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: UpdateTerrenoDto }) =>
      terrenosService.update(id, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.lists() });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.detail(variables.id) });
    },
  });

  // Excluir
  const removeMutation = useMutation({
    mutationFn: (id: number) => terrenosService.remove(id),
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

