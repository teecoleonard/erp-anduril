import { useQuery, useMutation, useQueryClient, UseQueryResult, UseMutationResult } from '@tanstack/react-query';
import { boletosService } from '../services/boletos.service';
import { Boleto, FilterBoletoDto } from '../types';
import { notificationService } from '../services/notification.service';

const QUERY_KEYS = {
  all: ['boletos'] as const,
  lists: () => [...QUERY_KEYS.all, 'list'] as const,
  list: (filters?: FilterBoletoDto) => [...QUERY_KEYS.lists(), filters] as const,
  details: () => [...QUERY_KEYS.all, 'detail'] as const,
  detail: (id: number) => [...QUERY_KEYS.details(), id] as const,
  byContrato: (contratoId: number) => [...QUERY_KEYS.all, 'contrato', contratoId] as const,
};

export const useBoletos = (filters?: FilterBoletoDto): {
  listQuery: UseQueryResult<Boleto[], Error>;
  useFindOne: (id: number) => UseQueryResult<Boleto, Error>;
  useFindByContrato: (contratoId: number) => UseQueryResult<Boleto[], Error>;
  removeMutation: UseMutationResult<void, Error, number>;
} => {
  const queryClient = useQueryClient();

  // Listar todos (com filtros opcionais)
  const listQuery = useQuery({
    queryKey: QUERY_KEYS.list(filters),
    queryFn: async () => {
      const data = await boletosService.findAll(filters);
      return data;
    },
  });

  // Buscar por ID
  const useFindOne = (id: number) => {
    return useQuery({
      queryKey: QUERY_KEYS.detail(id),
      queryFn: () => boletosService.findOne(id),
      enabled: !!id,
    });
  };

  // Buscar por contrato
  const useFindByContrato = (contratoId: number) => {
    return useQuery({
      queryKey: QUERY_KEYS.byContrato(contratoId),
      queryFn: () => boletosService.findByContrato(contratoId),
      enabled: !!contratoId,
    });
  };

  // Remover boleto
  const removeMutation = useMutation({
    mutationFn: (id: number) => boletosService.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.all });
      notificationService.success('✓ Boleto excluído', 'Boleto excluído com sucesso');
    },
    onError: (error: any) => {
      const errorMessage = error?.response?.data?.message || 'Erro ao excluir boleto';
      notificationService.error('Erro ao excluir boleto', errorMessage);
    },
  });

  return {
    listQuery,
    useFindOne,
    useFindByContrato,
    removeMutation,
  };
};

