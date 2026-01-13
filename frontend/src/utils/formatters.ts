import { format, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale/pt-BR';

/**
 * Formata data para exibição
 */
export const formatDate = (date: string | undefined | null): string => {
  if (!date) return '-';
  try {
    return format(parseISO(date), 'dd/MM/yyyy', { locale: ptBR });
  } catch {
    return date;
  }
};

/**
 * Formata data e hora para exibição
 */
export const formatDateTime = (date: string | undefined | null): string => {
  if (!date) return '-';
  try {
    return format(parseISO(date), 'dd/MM/yyyy HH:mm', { locale: ptBR });
  } catch {
    return date;
  }
};

/**
 * Formata valor monetário
 */
export const formatCurrency = (value: number | undefined | null): string => {
  if (value === undefined || value === null) return 'R$ 0,00';
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(value);
};

/**
 * Formata CPF/CNPJ
 */
export const formatCPFCNPJ = (value: string | undefined | null): string => {
  if (!value) return '-';
  const cleaned = value.replace(/\D/g, '');
  
  if (cleaned.length === 11) {
    // CPF: 000.000.000-00
    return cleaned.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
  } else if (cleaned.length === 14) {
    // CNPJ: 00.000.000/0000-00
    return cleaned.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5');
  }
  
  return value;
};

/**
 * Formata CEP
 */
export const formatCEP = (value: string | undefined | null): string => {
  if (!value) return '-';
  const cleaned = value.replace(/\D/g, '');
  if (cleaned.length === 8) {
    return cleaned.replace(/(\d{5})(\d{3})/, '$1-$2');
  }
  return value;
};

/**
 * Formata telefone
 */
export const formatPhone = (value: string | undefined | null): string => {
  if (!value) return '-';
  const cleaned = value.replace(/\D/g, '');
  if (cleaned.length === 10) {
    return cleaned.replace(/(\d{2})(\d{4})(\d{4})/, '($1) $2-$3');
  } else if (cleaned.length === 11) {
    return cleaned.replace(/(\d{2})(\d{5})(\d{4})/, '($1) $2-$3');
  }
  return value;
};

/**
 * Formata tamanho de arquivo em bytes para formato legível
 */
export const formatBytes = (bytes: number): string => {
  if (bytes === 0) return '0 Bytes';
  if (bytes < 0) return '0 Bytes'; // Validação para valores negativos
  if (bytes < 1) return bytes.toFixed(2) + ' Bytes'; // Trata valores entre 0 e 1

  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));

  // Garantir que o índice está dentro dos limites do array
  const safeIndex = Math.max(0, Math.min(i, sizes.length - 1));

  return Math.round((bytes / Math.pow(k, safeIndex)) * 100) / 100 + ' ' + sizes[safeIndex];
};
