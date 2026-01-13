/**
 * Constantes e Validações para Sistema de Arquivos
 * Centraliza regras de segurança e negócio
 */

// Extensões permitidas para cada tipo
export const ALLOWED_EXTENSIONS = {
  CNAB: ['.txt', '.REM', '.rem'],
  RETORNO: ['.txt', '.REM', '.rem', '.ret', '.RET'],
  BACKUP: ['.sqlite', '.db'],
} as const;

// Nomes reservados do Windows que não podem ser usados
export const WINDOWS_RESERVED_NAMES = [
  'CON', 'PRN', 'AUX', 'NUL',
  'COM1', 'COM2', 'COM3', 'COM4', 'COM5', 'COM6', 'COM7', 'COM8', 'COM9',
  'LPT1', 'LPT2', 'LPT3', 'LPT4', 'LPT5', 'LPT6', 'LPT7', 'LPT8', 'LPT9',
];

// Caracteres proibidos em nomes de arquivo
export const FORBIDDEN_FILENAME_CHARS = /[<>:"|?*\x00-\x1f]/g;

/**
 * Valida extensão de arquivo
 * @param filename Nome do arquivo ou caminho
 * @param allowed Array de extensões permitidas (ex: ['.txt', '.REM'])
 * @returns true se extensão é válida
 */
export function isValidExtension(filename: string, allowed: readonly string[]): boolean {
  const ext = filename.toLowerCase().slice(filename.lastIndexOf('.'));
  return allowed.map(e => e.toLowerCase()).includes(ext);
}

/**
 * Valida se nome é reservado no Windows
 * @param filename Nome do arquivo (sem path)
 * @returns true se nome é reservado
 */
export function isWindowsReservedName(filename: string): boolean {
  const nameWithoutExt = filename.split('.')[0].toUpperCase();
  return WINDOWS_RESERVED_NAMES.includes(nameWithoutExt);
}

/**
 * Valida se nome contém caracteres proibidos
 * @param filename Nome do arquivo
 * @returns true se contém caracteres proibidos
 */
export function hasForbiddenChars(filename: string): boolean {
  return FORBIDDEN_FILENAME_CHARS.test(filename);
}

/**
 * Valida path para path traversal e outros ataques
 * @param fullPath Caminho completo
 * @param filename Nome do arquivo
 * @returns Array de erros (vazio se válido)
 */
export function validateFilePath(fullPath: string, filename: string): string[] {
  const errors: string[] = [];

  // Verificar path traversal
  if (fullPath.includes('..')) {
    errors.push('Path traversal detectado: ".." não é permitido');
  }

  // Verificar se path escapa do diretório esperado
  const normalizedPath = fullPath.replace(/\\/g, '/');
  if (normalizedPath.startsWith('../')) {
    errors.push('Tentativa de saída do diretório permitido');
  }

  // Verificar nome reservado Windows
  if (isWindowsReservedName(filename)) {
    errors.push(`Nome reservado do Windows: ${filename}`);
  }

  // Verificar caracteres proibidos
  if (hasForbiddenChars(filename)) {
    errors.push('Nome contém caracteres inválidos: < > : " | ? *');
  }

  // Verificar se é um arquivo, não diretório
  if (filename.endsWith('/') || filename.endsWith('\\')) {
    errors.push('Caminho não pode ser um diretório');
  }

  return errors;
}

/**
 * Valida arquivo CNAB
 * @param filename Nome do arquivo
 * @param allowedExt Extensões permitidas (ex: ['.txt', '.REM'])
 * @returns Array de erros (vazio se válido)
 */
export function validateCNABFile(filename: string, allowedExt: readonly string[]): string[] {
  const errors: string[] = [];

  // Validar extensão
  if (!isValidExtension(filename, allowedExt)) {
    const exts = allowedExt.join(', ');
    errors.push(`Extensão inválida. Permitidas: ${exts}`);
  }

  // Validar nome reservado
  if (isWindowsReservedName(filename)) {
    errors.push(`Nome reservado: ${filename}`);
  }

  // Validar caracteres
  if (hasForbiddenChars(filename)) {
    errors.push('Nome contém caracteres inválidos');
  }

  return errors;
}

/**
 * Sanitiza nome de arquivo removendo caracteres perigosos
 * @param filename Nome original
 * @returns Nome sanitizado
 */
export function sanitizeFilename(filename: string): string {
  // Remover caracteres proibidos
  let sanitized = filename.replace(FORBIDDEN_FILENAME_CHARS, '_');
  
  // Se virou nome reservado, adicionar prefixo
  if (isWindowsReservedName(sanitized)) {
    sanitized = `file_${sanitized}`;
  }

  return sanitized;
}

/**
 * Gera nome seguro para arquivo com timestamp
 * @param baseFileName Nome base (sem extensão)
 * @param extension Extensão (com ponto, ex: '.txt')
 * @returns Nome seguro com timestamp
 */
export function generateSafeFilename(baseFileName: string, extension: string): string {
  const sanitized = sanitizeFilename(baseFileName);
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, -5);
  return `${sanitized}-${timestamp}${extension}`;
}
