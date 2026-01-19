/**
 * Performance Monitor - Monitora métricas de performance
 *
 * Implementado conforme recomendação de Performance (Fase 3, Step 5)
 * Coleta métricas de startup, memória e operações
 */

import { logger } from './logger';

/**
 * Métricas de performance coletadas
 */
interface PerformanceMetric {
  name: string;
  startTime: number;
  endTime?: number;
  duration?: number;
  metadata?: Record<string, unknown>;
}

/**
 * Classe para monitorar performance da aplicação
 */
export class PerformanceMonitor {
  private metrics: Map<string, PerformanceMetric> = new Map();
  private appStartTime: number = performance.now();

  /**
   * Marca o início de uma operação
   */
  startMeasure(name: string, metadata?: Record<string, unknown>): void {
    this.metrics.set(name, {
      name,
      startTime: performance.now(),
      metadata,
    });
    logger.debug(`[Performance] Iniciando medição: ${name}`);
  }

  /**
   * Marca o fim de uma operação e calcula duração
   */
  endMeasure(name: string): number {
    const metric = this.metrics.get(name);
    if (!metric) {
      logger.warn(`[Performance] Métrica não encontrada: ${name}`);
      return 0;
    }

    metric.endTime = performance.now();
    metric.duration = metric.endTime - metric.startTime;

    logger.debug(`[Performance] Medição concluída: ${name} (${metric.duration.toFixed(2)}ms)`);

    return metric.duration;
  }

  /**
   * Obtém duração de uma métrica
   */
  getDuration(name: string): number {
    const metric = this.metrics.get(name);
    if (!metric || !metric.duration) {
      return 0;
    }
    return metric.duration;
  }

  /**
   * Obtém tempo total desde startup da aplicação
   */
  getElapsedSinceStart(): number {
    return performance.now() - this.appStartTime;
  }

  /**
   * Obtém estatísticas de memória
   */
  getMemoryStats(): {
    heapUsed: string;
    heapTotal: string;
    external: string;
    rss: string;
  } {
    const memUsage = process.memoryUsage();
    return {
      heapUsed: `${(memUsage.heapUsed / 1024 / 1024).toFixed(2)} MB`,
      heapTotal: `${(memUsage.heapTotal / 1024 / 1024).toFixed(2)} MB`,
      external: `${(memUsage.external / 1024 / 1024).toFixed(2)} MB`,
      rss: `${(memUsage.rss / 1024 / 1024).toFixed(2)} MB`,
    };
  }

  /**
   * Obtém todas as métricas coletadas
   */
  getAllMetrics(): Array<{
    name: string;
    duration: number | undefined;
    metadata?: Record<string, unknown>;
  }> {
    return Array.from(this.metrics.values()).map((m) => ({
      name: m.name,
      duration: m.duration,
      metadata: m.metadata,
    }));
  }

  /**
   * Exibe relatório de performance
   */
  printReport(): void {
    const elapsed = this.getElapsedSinceStart();
    const memory = this.getMemoryStats();
    const metrics = this.getAllMetrics();

    const report = [
      '',
      '╔════════════════════════════════════════════════════════════╗',
      '║          RELATÓRIO DE PERFORMANCE DA APLICAÇÃO             ║',
      '╠════════════════════════════════════════════════════════════╣',
      `║ Tempo total desde startup: ${elapsed.toFixed(2)}ms`,
      `║ Heap usado: ${memory.heapUsed}`,
      `║ Heap total: ${memory.heapTotal}`,
      `║ RSS: ${memory.rss}`,
      '║',
      '║ Métricas de operações:',
      ...metrics.map((m) => `║  - ${m.name}: ${(m.duration ?? 0).toFixed(2)}ms`),
      '╚════════════════════════════════════════════════════════════╝',
      '',
    ].join('\n');

    logger.info(report);
  }

  /**
   * Limpa todas as métricas
   */
  clear(): void {
    this.metrics.clear();
    logger.debug('[Performance] Métricas limpas');
  }

  /**
   * Calcula média de duração de múltiplas métricas
   */
  getAverageDuration(pattern: string): number {
    const matchingMetrics = Array.from(this.metrics.values()).filter((m) =>
      m.name.includes(pattern)
    );

    if (matchingMetrics.length === 0) {
      return 0;
    }

    const total = matchingMetrics.reduce((sum, m) => sum + (m.duration ?? 0), 0);
    return total / matchingMetrics.length;
  }
}

// Singleton instance
let instance: PerformanceMonitor | null = null;

/**
 * Obtém instância singleton do monitor de performance
 */
export function getPerformanceMonitor(): PerformanceMonitor {
  if (!instance) {
    instance = new PerformanceMonitor();
  }
  return instance;
}
