import * as fs from 'fs';
import * as path from 'path';
import { execSync } from 'child_process';
import { logger } from '../modules/logger';

export interface ValidationResult {
  valid: boolean;
  error?: string;
}

// Cache para evitar buscas repetidas (melhoria de performance - Fase 2)
let cachedNodePath: string | null = null;

/**
 * Valida se o executável Node.js é válido e pode ser executado
 */
export function validateNodeExecutable(nodePath: string): ValidationResult {
  try {
    if (!fs.existsSync(nodePath)) {
      return { valid: false, error: `Arquivo não existe: ${nodePath}` };
    }

    const stat = fs.statSync(nodePath);
    if (stat.isDirectory()) {
      return { valid: false, error: `É um diretório, não um executável: ${nodePath}` };
    }

    // Verifica tamanho mínimo (Node.exe deve ter pelo menos 30MB)
    const sizeInMb = stat.size / (1024 * 1024);
    if (stat.size < 30 * 1024 * 1024) {
      return {
        valid: false,
        error: `Arquivo muito pequeno (${sizeInMb.toFixed(1)}MB). Pode estar corrompido ou incompleto.`,
      };
    }

    // Verifica permissões de leitura
    try {
      fs.accessSync(nodePath, fs.constants.R_OK);
    } catch {
      return { valid: false, error: `Sem permissão de leitura: ${nodePath}` };
    }

    // Verifica permissões de execução (Windows usa R_OK + X_OK)
    if (process.platform !== 'win32') {
      try {
        fs.accessSync(nodePath, fs.constants.X_OK);
      } catch {
        return { valid: false, error: `Sem permissão de execução: ${nodePath}` };
      }
    }

    // Verifica se começa com assinatura de executável
    const buffer = Buffer.alloc(2);
    const fd = fs.openSync(nodePath, 'r');
    fs.readSync(fd, buffer, 0, 2, 0);
    fs.closeSync(fd);

    // Executáveis Windows começam com "MZ"
    const magicNumber = buffer.toString('hex');
    if (process.platform === 'win32' && magicNumber !== '4d5a') {
      logger.warn(`Magic number inesperado para executável Windows: ${magicNumber}`);
    }

    return { valid: true };
  } catch (error) {
    return {
      valid: false,
      error: `Erro ao validar: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}

/**
 * Obtém o caminho do executável Node.js a ser usado
 * Implementa cache para evitar buscas repetidas (melhoria de performance)
 */
export function getNodeExecutablePath(isDev: boolean): string {
  if (isDev) {
    logger.info('Modo desenvolvimento: usando Node.js do sistema');
    return 'node';
  }

  // Retornar cache se disponível
  if (cachedNodePath) {
    logger.debug(`[Cache] Retornando Node.js cacheado: ${cachedNodePath}`);
    return cachedNodePath;
  }

  // Em produção, tenta usar o Node.js incluído no build
  const possibleNodePaths = [
    path.join(process.resourcesPath, 'node', 'node.exe'), // Windows
    path.join(process.resourcesPath, 'node', 'bin', 'node.exe'),
    path.join(process.resourcesPath, 'node', 'node'), // Linux/Mac
    path.join(process.resourcesPath, 'node', 'bin', 'node'),
  ];

  logger.info(`Procurando Node.js incluído em: ${process.resourcesPath}/node/`);

  for (const nodePath of possibleNodePaths) {
    logger.debug(`Verificando: ${nodePath} ${fs.existsSync(nodePath) ? '✓' : '✗'}`);
    if (fs.existsSync(nodePath)) {
      logger.info(`✓ Node.js incluído encontrado: ${nodePath}`);
      // Cachear para uso futuro
      cachedNodePath = nodePath;
      return nodePath;
    }
  }

  // Se não encontrou, tenta do sistema
  logger.warn('Node.js incluído não encontrado, tentando usar o do sistema');

  try {
    execSync('node --version', { stdio: 'ignore', timeout: 2000 });
    logger.info('✓ Node.js do sistema encontrado');
    return 'node';
  } catch {
    // Retorna fallback mesmo que não exista
    const fallbackPath =
      process.platform === 'win32'
        ? path.join(process.resourcesPath, 'node', 'node.exe')
        : path.join(process.resourcesPath, 'node', 'node');

    logger.error(
      `✗ Node.js não encontrado (nem incluído nem do sistema). Tentando: ${fallbackPath}`
    );
    return fallbackPath;
  }
}
