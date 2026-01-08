import { useMutation, UseMutationResult } from '@tanstack/react-query';
import { cnabService, GerarRemessaDto, ImportarRetornoDto, GerarRemessaResponse, ImportarRetornoResponse } from '../services/cnab.service';

export const useCNAB = (): {
  gerarRemessaMutation: UseMutationResult<GerarRemessaResponse, Error, GerarRemessaDto, unknown>;
  importarRetornoMutation: UseMutationResult<ImportarRetornoResponse, Error, ImportarRetornoDto, unknown>;
} => {
  const gerarRemessaMutation = useMutation({
    mutationFn: (data: GerarRemessaDto) => cnabService.gerarRemessa(data),
  });

  const importarRetornoMutation = useMutation({
    mutationFn: (data: ImportarRetornoDto) => cnabService.importarRetorno(data),
  });

  return {
    gerarRemessaMutation,
    importarRetornoMutation,
  };
};

