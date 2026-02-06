import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { contratosService } from '../services/contratos.service';
import { CreateContratoDto, UpdateContratoDto } from '../types';

const QUERY_KEYS = {
  all: ['contratos'] as const,
  lists: () => [...QUERY_KEYS.all, 'list'] as const,
  details: () => [...QUERY_KEYS.all, 'detail'] as const,
  detail: (id: number) => [...QUERY_KEYS.details(), id] as const,
};

export const useContratos = () => {
  const queryClient = useQueryClient();

  // Listar todos
  const listQuery = useQuery({
    queryKey: QUERY_KEYS.lists(),
    queryFn: () => contratosService.findAll(),
  });

  // Buscar por ID
  const useFindOne = (id: number) => {
    return useQuery({
      queryKey: QUERY_KEYS.detail(id),
      queryFn: () => contratosService.findOne(id),
      enabled: !!id,
    });
  };

  // Criar
  const createMutation = useMutation({
    mutationFn: (data: CreateContratoDto) => contratosService.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.lists() });
    },
  });

  // Atualizar
  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: UpdateContratoDto }) =>
      contratosService.update(id, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.lists() });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.detail(variables.id) });
    },
  });

  // Excluir
  const removeMutation = useMutation({
    mutationFn: (id: number) => contratosService.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.lists() });
    },
  });

  // Aplicar reajuste
  const reajusteMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: { indice_de_reajuste: number; data_do_reajuste?: string } }) =>
      contratosService.aplicarReajuste(id, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.lists() });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.detail(variables.id) });
    },
  });

  // ✨ NOVO: Aplicar ajuste manual
  const ajusteManualMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: { data_vencimento: string } }) =>
      contratosService.aplicarAjusteManual(id, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.lists() });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.detail(variables.id) });
    },
  });

  return {
    listQuery,
    useFindOne,
    createMutation,
    updateMutation,
    removeMutation,
    reajusteMutation,
    ajusteManualMutation,
  };
};

