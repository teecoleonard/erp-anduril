/**
 * Utilitário para limpar dados antes de enviar para o backend.
 * Remove strings vazias, undefined, null e valores inválidos.
 */

/**
 * Remove strings vazias, undefined, null e valores inválidos de um objeto
 */
export function cleanData<T extends Record<string, any>>(data: T): Partial<T> {
  const cleaned: Partial<T> = {};

  for (const [key, value] of Object.entries(data)) {
    // Pula valores undefined ou null
    if (value === undefined || value === null) {
      continue;
    }

    // Pula NaN (valores numéricos inválidos)
    if (typeof value === 'number' && isNaN(value)) {
      continue;
    }

    // Pula strings vazias (exceto se for um campo obrigatório que pode ser string vazia)
    if (typeof value === 'string' && value.trim() === '') {
      continue;
    }

    // Para arrays, remove se estiver vazio
    if (Array.isArray(value) && value.length === 0) {
      continue;
    }

    // Para objetos, limpa recursivamente
    if (typeof value === 'object' && !Array.isArray(value) && !(value instanceof Date)) {
      const cleanedObject = cleanData(value);
      // Só adiciona se o objeto tiver pelo menos uma propriedade
      if (Object.keys(cleanedObject).length > 0) {
        cleaned[key as keyof T] = cleanedObject as T[keyof T];
      }
      continue;
    }

    // Mantém o valor
    cleaned[key as keyof T] = value;
  }

  return cleaned;
}

/**
 * Remove máscaras de CPF/CNPJ, CEP, telefone, etc.
 */
export function removeMasks(value: string): string {
  if (typeof value !== 'string') return value;
  return value.replace(/\D/g, '');
}

/**
 * Limpa e prepara dados de formulário para envio ao backend
 */
export function prepareFormData<T extends Record<string, any>>(
  data: T,
  options?: {
    removeMasksFrom?: string[]; // Campos que devem ter máscaras removidas
    keepEmptyStrings?: string[]; // Campos que devem manter strings vazias
  },
): Partial<T> {
  const cleaned = { ...data };

  // Remove máscaras dos campos especificados
  if (options?.removeMasksFrom) {
    for (const field of options.removeMasksFrom) {
      if (field in cleaned) {
        const value = cleaned[field as keyof T];
        // Converte para string se necessário (pode vir como número do banco)
        if (value !== null && value !== undefined) {
          const stringValue = String(value);
          (cleaned as any)[field] = removeMasks(stringValue);
        }
      }
    }
  }

  // Limpa o objeto
  const result = cleanData(cleaned);

  // Restaura strings vazias para campos especificados
  if (options?.keepEmptyStrings) {
    for (const field of options.keepEmptyStrings) {
      if (data[field] === '') {
        result[field as keyof T] = '' as T[keyof T];
      }
    }
  }

  return result;
}

