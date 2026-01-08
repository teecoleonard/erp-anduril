import { useMutation } from '@tanstack/react-query';
import { cnabService, GerarRemessaDto, ImportarRetornoDto } from '../services/cnab.service';

export const useCNAB = () => {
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

