import { useCallback } from 'react';

type MaskType = 'cpf' | 'cnpj' | 'cpfCnpj' | 'phone' | 'cep' | 'currency';

export const useMask = () => {
  const applyMask = useCallback((value: string, type: MaskType): string => {
    const cleaned = value.replace(/\D/g, '');

    switch (type) {
      case 'cpf':
        return cleaned
          .replace(/(\d{3})(\d)/, '$1.$2')
          .replace(/(\d{3})(\d)/, '$1.$2')
          .replace(/(\d{3})(\d{1,2})$/, '$1-$2')
          .slice(0, 14);

      case 'cnpj':
        return cleaned
          .replace(/(\d{2})(\d)/, '$1.$2')
          .replace(/(\d{3})(\d)/, '$1.$2')
          .replace(/(\d{3})(\d)/, '$1/$2')
          .replace(/(\d{4})(\d{1,2})$/, '$1-$2')
          .slice(0, 18);

      case 'cpfCnpj':
        if (cleaned.length <= 11) {
          return cleaned
            .replace(/(\d{3})(\d)/, '$1.$2')
            .replace(/(\d{3})(\d)/, '$1.$2')
            .replace(/(\d{3})(\d{1,2})$/, '$1-$2')
            .slice(0, 14);
        } else {
          return cleaned
            .replace(/(\d{2})(\d)/, '$1.$2')
            .replace(/(\d{3})(\d)/, '$1.$2')
            .replace(/(\d{3})(\d)/, '$1/$2')
            .replace(/(\d{4})(\d{1,2})$/, '$1-$2')
            .slice(0, 18);
        }

      case 'phone':
        if (cleaned.length <= 10) {
          return cleaned
            .replace(/(\d{2})(\d)/, '($1) $2')
            .replace(/(\d{4})(\d{1,4})$/, '$1-$2')
            .slice(0, 14);
        } else {
          return cleaned
            .replace(/(\d{2})(\d)/, '($1) $2')
            .replace(/(\d{5})(\d{1,4})$/, '$1-$2')
            .slice(0, 15);
        }

      case 'cep':
        return cleaned.replace(/(\d{5})(\d{1,3})$/, '$1-$2').slice(0, 9);

      case 'currency':
        const number = parseFloat(cleaned) / 100;
        return new Intl.NumberFormat('pt-BR', {
          style: 'currency',
          currency: 'BRL',
        }).format(number);

      default:
        return value;
    }
  }, []);

  const removeMask = useCallback((value: string): string => {
    return value.replace(/\D/g, '');
  }, []);

  return { applyMask, removeMask };
};

