/**
 * Lazy Loading Module - Carrega módulos sob demanda
 *
 * Implementado conforme recomendação de Performance (Fase 3, Step 5)
 * Reduz tempo de startup carregando apenas módulos necessários
 */

import { logger } from './logger';

/**
 * Cache para módulos carregados dinamicamente
 */
const moduleCache = new Map<string, unknown>();

/**
 * Carrega um módulo dinamicamente com cache
 * @param modulePath - Caminho do módulo a carregar
 * @returns Promise com o módulo carregado
 */
export async function lazyLoadModule<T = unknown>(modulePath: string): Promise<T> {
  // Verificar cache primeiro
  if (moduleCache.has(modulePath)) {
    logger.debug(`[LazyLoader] Módulo em cache: ${modulePath}`);
    return moduleCache.get(modulePath) as T;
  }

  try {
    logger.debug(`[LazyLoader] Carregando módulo: ${modulePath}`);
    const startTime = performance.now();

    // Importar dinâmicamente
    const module = (await import(modulePath)) as T;

    // Armazenar em cache
    moduleCache.set(modulePath, module);

    const loadTime = (performance.now() - startTime).toFixed(2);
    logger.info(`[LazyLoader] Módulo carregado: ${modulePath} (${loadTime}ms)`);

    return module;
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    logger.error(`[LazyLoader] Erro ao carregar módulo ${modulePath}: ${msg}`);
    throw error;
  }
}

/**
 * Limpa o cache de módulos
 */
export function clearModuleCache(): void {
  moduleCache.clear();
  logger.info('[LazyLoader] Cache de módulos limpo');
}

/**
 * Retorna informações sobre módulos em cache
 */
export function getCacheInfo(): {
  modules: string[];
  count: number;
  size: string;
} {
  const modules = Array.from(moduleCache.keys());
  const count = moduleCache.size;

  // Calcular tamanho aproximado em memória
  const size = modules.reduce((total, key) => {
    const mod = moduleCache.get(key);
    const str = JSON.stringify(mod).length;
    return total + str;
  }, 0);

  const sizeKb = (size / 1024).toFixed(2);

  return {
    modules,
    count,
    size: `${sizeKb} KB`,
  };
}

/**
 * Pré-carrega módulos críticos para melhor performance
 * @param modulePaths - Array de caminhos de módulos a pré-carregar
 */
export async function preloadModules(modulePaths: string[]): Promise<void> {
  logger.info(`[LazyLoader] Pré-carregando ${modulePaths.length} módulos críticos`);

  const startTime = performance.now();
  const results = await Promise.allSettled(modulePaths.map((path) => lazyLoadModule(path)));

  const successful = results.filter((r) => r.status === 'fulfilled').length;
  const failed = results.filter((r) => r.status === 'rejected').length;
  const loadTime = (performance.now() - startTime).toFixed(2);

  logger.info(
    `[LazyLoader] Pré-carregamento concluído: ${successful} sucesso, ${failed} falhas (${loadTime}ms)`
  );

  if (failed > 0) {
    results.forEach((result, index) => {
      if (result.status === 'rejected') {
        logger.warn(`[LazyLoader] Falha ao pré-carregar ${modulePaths[index]}: ${result.reason}`);
      }
    });
  }
}

/**
 * Devolve o cache para análise/debug
 */
export function getModuleCache(): Map<string, unknown> {
  return new Map(moduleCache);
}
