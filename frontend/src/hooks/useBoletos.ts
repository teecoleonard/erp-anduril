import { useQuery } from '@tanstack/react-query';
import { boletosService } from '../services/boletos.service';
import { FilterBoletoDto } from '../types';

const QUERY_KEYS = {
  all: ['boletos'] as const,
  lists: () => [...QUERY_KEYS.all, 'list'] as const,
  list: (filters?: FilterBoletoDto) => [...QUERY_KEYS.lists(), filters] as const,
  details: () => [...QUERY_KEYS.all, 'detail'] as const,
  detail: (id: number) => [...QUERY_KEYS.details(), id] as const,
  byContrato: (contratoId: number) => [...QUERY_KEYS.all, 'contrato', contratoId] as const,
};

export const useBoletos = (filters?: FilterBoletoDto) => {
  // Listar todos (com filtros opcionais)
  const listQuery = useQuery({
    queryKey: QUERY_KEYS.list(filters),
    queryFn: () => boletosService.findAll(filters),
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

  return {
    listQuery,
    useFindOne,
    useFindByContrato,
  };
};

