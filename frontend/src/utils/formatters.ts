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

/**
 * Parseia valor monetário de input do usuário (aceita formato português ou americano)
 * Exemplos:
 * - "1500" → 1500
 * - "1.500,00" (pt-BR) → 1500
 * - "1,500.00" (en-US) → 1500
 * 
 * @param value - String com valor monetário
 * @returns Número em reais
 */
export const parseCurrencyInput = (value: string | null | undefined): number | null => {
  if (!value || typeof value !== 'string') return null;
  
  // Remove espaços em branco
  let cleaned = value.trim();
  if (!cleaned) return null;

  // Remove "R$" se presente
  cleaned = cleaned.replace(/R\$\s*/g, '').trim();
  
  // Se não contém separadores, assume número simples (1500)
  if (!/[.,]/.test(cleaned)) {
    const num = parseFloat(cleaned);
    return isNaN(num) ? null : num;
  }

  // Detecta qual formato:
  // - Se último separador é "," → formato pt-BR (1.500,00)
  // - Se último separador é "." → formato en-US (1,500.00)
  const lastDot = cleaned.lastIndexOf('.');
  const lastComma = cleaned.lastIndexOf(',');
  
  let normalized = cleaned;
  
  if (lastDot > lastComma) {
    // Formato: 1,500.00 (en-US) - trocar tem que remover vírgulas e manter ponto
    normalized = cleaned.replace(/,/g, '');
  } else {
    // Formato: 1.500,00 (pt-BR) - remover pontos, trocar vírgula por ponto
    normalized = cleaned.replace(/\./g, '').replace(',', '.');
  }

  const num = parseFloat(normalized);
  return isNaN(num) || num < 0 ? null : num;
};

/**
 * Converte reais (número decimal) para centavos (inteiro)
 * Exemplo: 1500 → 150000
 * 
 * @param reais - Valor em reais
 * @returns Valor em centavos
 */
export const reaisToCentavos = (reais: number | null | undefined): number => {
  if (reais === null || reais === undefined) return 0;
  return Math.round(reais * 100);
};

/**
 * Converte centavos (inteiro) para reais (número decimal)
 * Exemplo: 150000 → 1500
 * 
 * @param centavos - Valor em centavos
 * @returns Valor em reais
 */
export const centavosToReais = (centavos: number | null | undefined): number => {
  if (centavos === null || centavos === undefined) return 0;
  return centavos / 100;
};

/**
 * Constante de configuração de locale para moeda
 */
export const CURRENCY_LOCALE = {
  locale: 'pt-BR',
  currency: 'BRL',
  decimalSeparator: ',',
  thousandsSeparator: '.',
  symbol: 'R$'
} as const;
