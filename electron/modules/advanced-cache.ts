/**
 * Advanced Caching Module - Cache de múltiplas camadas
 *
 * Implementado conforme recomendação de Performance (Fase 3, Step 5)
 * Implementa LRU cache, TTL cache e lazy evaluation
 */

import { logger } from './logger';

/**
 * Opções de cache
 */
interface CacheOptions {
  maxSize?: number; // Máximo de items no cache (LRU)
  ttl?: number; // Time to live em millisegundos
  onEvict?: (key: string, value: unknown) => void; // Callback quando item é removido
}

/**
 * Item do cache com metadados
 */
interface CacheItem<T> {
  value: T;
  timestamp: number;
  accessCount: number;
  lastAccess: number;
}

/**
 * Cache LRU com suporte a TTL
 */
export class AdvancedCache<T> {
  private cache: Map<string, CacheItem<T>> = new Map();
  private maxSize: number;
  private ttl: number | undefined;
  private onEvict?: (key: string, value: unknown) => void;

  constructor(options: CacheOptions = {}) {
    this.maxSize = options.maxSize ?? 100;
    this.ttl = options.ttl;
    this.onEvict = options.onEvict;
  }

  /**
   * Define um valor no cache
   */
  set(key: string, value: T): void {
    // Se atingiu limite, remover item menos usado
    if (this.cache.size >= this.maxSize && !this.cache.has(key)) {
      const lruKey = this.getLRUKey();
      if (lruKey) {
        this.delete(lruKey);
      }
    }

    const item: CacheItem<T> = {
      value,
      timestamp: Date.now(),
      accessCount: 0,
      lastAccess: Date.now(),
    };

    this.cache.set(key, item);
    logger.debug(`[Cache] Set: ${key}`);
  }

  /**
   * Obtém um valor do cache
   */
  get(key: string): T | undefined {
    const item = this.cache.get(key);

    if (!item) {
      return undefined;
    }

    // Verificar TTL
    if (this.ttl && Date.now() - item.timestamp > this.ttl) {
      this.delete(key);
      return undefined;
    }

    // Atualizar metadados de acesso
    item.accessCount++;
    item.lastAccess = Date.now();

    return item.value;
  }

  /**
   * Verifica se chave existe e não expirou
   */
  has(key: string): boolean {
    const item = this.cache.get(key);
    if (!item) return false;

    if (this.ttl && Date.now() - item.timestamp > this.ttl) {
      this.delete(key);
      return false;
    }

    return true;
  }

  /**
   * Remove um item do cache
   */
  delete(key: string): boolean {
    const item = this.cache.get(key);
    if (item && this.onEvict) {
      this.onEvict(key, item.value);
    }
    const result = this.cache.delete(key);
    if (result) {
      logger.debug(`[Cache] Deleted: ${key}`);
    }
    return result;
  }

  /**
   * Limpa todo o cache
   */
  clear(): void {
    this.cache.forEach((item, key) => {
      if (this.onEvict) {
        this.onEvict(key, item.value);
      }
    });
    this.cache.clear();
    logger.info('[Cache] Cache limpo');
  }

  /**
   * Obtém estatísticas do cache
   */
  getStats(): {
    size: number;
    maxSize: number;
    fillRate: string;
    averageAccessCount: number;
    totalAccess: number;
  } {
    const items = Array.from(this.cache.values());
    const totalAccess = items.reduce((sum, item) => sum + item.accessCount, 0);
    const averageAccess = items.length > 0 ? totalAccess / items.length : 0;

    return {
      size: this.cache.size,
      maxSize: this.maxSize,
      fillRate: `${((this.cache.size / this.maxSize) * 100).toFixed(1)}%`,
      averageAccessCount: averageAccess,
      totalAccess,
    };
  }

  /**
   * Encontra a chave com menos acessos recentes (LRU)
   */
  private getLRUKey(): string | undefined {
    let lruKey: string | undefined;
    let minLastAccess = Date.now();

    this.cache.forEach((item, key) => {
      if (item.lastAccess < minLastAccess) {
        minLastAccess = item.lastAccess;
        lruKey = key;
      }
    });

    return lruKey;
  }
}

/**
 * Cache com lazy evaluation
 */
export class LazyCache<T> {
  private cache: AdvancedCache<T>;
  private loaders: Map<string, () => Promise<T>> = new Map();

  constructor(options: CacheOptions = {}) {
    this.cache = new AdvancedCache(options);
  }

  /**
   * Registra um loader para chave
   */
  registerLoader(key: string, loader: () => Promise<T>): void {
    this.loaders.set(key, loader);
    logger.debug(`[LazyCache] Loader registrado: ${key}`);
  }

  /**
   * Obtém valor, carregando se necessário
   */
  async get(key: string): Promise<T | undefined> {
    // Verificar cache
    const cached = this.cache.get(key);
    if (cached) {
      logger.debug(`[LazyCache] Cache hit: ${key}`);
      return cached;
    }

    // Buscar loader
    const loader = this.loaders.get(key);
    if (!loader) {
      logger.warn(`[LazyCache] Nenhum loader para: ${key}`);
      return undefined;
    }

    // Executar loader e cachear
    try {
      logger.debug(`[LazyCache] Carregando: ${key}`);
      const value = await loader();
      this.cache.set(key, value);
      logger.info(`[LazyCache] ✓ Carregado: ${key}`);
      return value;
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      logger.error(`[LazyCache] ✗ Erro ao carregar ${key}: ${msg}`);
      return undefined;
    }
  }

  /**
   * Pré-carrega todos os valores registrados
   */
  async preloadAll(): Promise<void> {
    logger.info(`[LazyCache] Pré-carregando ${this.loaders.size} valores`);

    const results = await Promise.allSettled(
      Array.from(this.loaders.keys()).map((key) => this.get(key))
    );

    const successful = results.filter((r) => r.status === 'fulfilled').length;
    logger.info(`[LazyCache] Pré-carregamento concluído: ${successful} sucessos`);
  }

  /**
   * Limpa cache
   */
  clear(): void {
    this.cache.clear();
  }

  /**
   * Obtém estatísticas
   */
  getStats(): { size: number; maxSize: number; fillRate: string; averageAccessCount: number; totalAccess: number } {
    return this.cache.getStats();
  }
}

/**
 * Factory para criar cache com singleton
 */
const cacheInstances = new Map<string, AdvancedCache<unknown>>();

export function getOrCreateCache<T>(name: string, options?: CacheOptions): AdvancedCache<T> {
  if (!cacheInstances.has(name)) {
    cacheInstances.set(name, new AdvancedCache(options));
  }
  return cacheInstances.get(name) as AdvancedCache<T>;
}

/**
 * Memoizer para funções custosas
 */
export function memoize<T extends (...args: unknown[]) => unknown>(
  fn: T,
  options?: CacheOptions
): T {
  const cache = new AdvancedCache<unknown>(options);

  return ((...args: unknown[]): unknown => {
    const key = JSON.stringify(args);
    const cached = cache.get(key);

    if (cached !== undefined) {
      logger.debug(`[Memoize] Cache hit para ${fn.name}`);
      return cached;
    }

    const result = fn(...args);
    cache.set(key, result);
    return result;
  }) as T;
}
