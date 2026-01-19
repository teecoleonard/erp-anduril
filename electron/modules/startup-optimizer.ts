/**
 * Startup Optimizer - Otimiza o processo de inicialização da aplicação
 *
 * Implementado conforme recomendação de Performance (Fase 3, Step 5)
 * Implementa padrões como lazy loading e deferred initialization
 */

import { logger } from './logger';
import { getPerformanceMonitor } from './performance-monitor';

/**
 * Tarefa de inicialização deferentida
 */
interface DeferredTask {
  name: string;
  priority: number; // 0 = crítico, 1 = alto, 2 = normal, 3 = baixo
  task: () => Promise<void> | void;
  delay?: number; // ms para esperar antes de executar
}

/**
 * Classe para gerenciar tarefas de startup otimizado
 */
export class StartupOptimizer {
  private criticalTasks: DeferredTask[] = [];
  private deferredTasks: DeferredTask[] = [];
  private monitor = getPerformanceMonitor();

  /**
   * Registra uma tarefa de inicialização
   */
  registerTask(
    name: string,
    task: () => Promise<void> | void,
    priority: number = 2,
    delay?: number
  ): void {
    const deferredTask: DeferredTask = { name, priority, task, delay };

    if (priority === 0 || priority === 1) {
      this.criticalTasks.push(deferredTask);
    } else {
      this.deferredTasks.push(deferredTask);
    }

    logger.debug(`[StartupOptimizer] Tarefa registrada: ${name} (prioridade: ${priority})`);
  }

  /**
   * Executa tarefas críticas (bloqueantes)
   */
  async executeCriticalTasks(): Promise<void> {
    logger.info(`[StartupOptimizer] Executando ${this.criticalTasks.length} tarefas críticas`);

    const sorted = this.criticalTasks.sort((a, b) => a.priority - b.priority);

    for (const task of sorted) {
      this.monitor.startMeasure(`task_${task.name}`);

      try {
        await Promise.resolve(task.task());
        const duration = this.monitor.endMeasure(`task_${task.name}`);
        logger.info(
          `[StartupOptimizer] ✓ Tarefa crítica concluída: ${task.name} (${duration.toFixed(2)}ms)`
        );
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        logger.error(`[StartupOptimizer] ✗ Erro na tarefa crítica ${task.name}: ${msg}`);
        throw error; // Falha crítica bloqueia startup
      }
    }
  }

  /**
   * Executa tarefas deferentidas (não-bloqueantes)
   */
  async executeDeferredTasks(): Promise<void> {
    logger.info(`[StartupOptimizer] Agendando ${this.deferredTasks.length} tarefas diferidas`);

    const sorted = this.deferredTasks.sort((a, b) => a.priority - b.priority);

    for (const task of sorted) {
      // Executar com delay opcional
      if (task.delay) {
        setTimeout(() => this.executeTask(task), task.delay);
      } else {
        // Usar setImmediate para não bloquear event loop
        setImmediate(() => this.executeTask(task));
      }
    }
  }

  /**
   * Executa uma tarefa individual
   */
  private async executeTask(task: DeferredTask): Promise<void> {
    this.monitor.startMeasure(`task_${task.name}`);

    try {
      await Promise.resolve(task.task());
      const duration = this.monitor.endMeasure(`task_${task.name}`);
      logger.debug(
        `[StartupOptimizer] ✓ Tarefa diferida concluída: ${task.name} (${duration.toFixed(2)}ms)`
      );
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      logger.warn(
        `[StartupOptimizer] ✗ Erro na tarefa diferida ${task.name}: ${msg} (não crítico)`
      );
      // Não lança erro - tarefas diferidas são opcionais
    }
  }

  /**
   * Aguarda conclusão de todas as tarefas deferentidas
   */
  async waitForDeferredTasks(timeout: number = 5000): Promise<void> {
    logger.debug(`[StartupOptimizer] Aguardando tarefas diferidas (timeout: ${timeout}ms)`);

    return new Promise((resolve) => {
      const timeoutId = setTimeout(() => {
        logger.warn('[StartupOptimizer] Timeout esperando tarefas diferidas');
        resolve();
      }, timeout);

      // Executar todas as tarefas
      Promise.all(
        this.deferredTasks.map(
          (task) =>
            new Promise<void>((taskResolve) => {
              setImmediate(async () => {
                await this.executeTask(task);
                taskResolve();
              });
            })
        )
      ).then(() => {
        clearTimeout(timeoutId);
        resolve();
      });
    });
  }

  /**
   * Obtém resumo de tarefas registradas
   */
  getSummary(): {
    critical: number;
    deferred: number;
    total: number;
  } {
    return {
      critical: this.criticalTasks.length,
      deferred: this.deferredTasks.length,
      total: this.criticalTasks.length + this.deferredTasks.length,
    };
  }

  /**
   * Limpa tarefas registradas
   */
  clear(): void {
    this.criticalTasks = [];
    this.deferredTasks = [];
    logger.debug('[StartupOptimizer] Tarefas limpas');
  }
}

// Singleton instance
let instance: StartupOptimizer | null = null;

/**
 * Obtém instância singleton do otimizador de startup
 */
export function getStartupOptimizer(): StartupOptimizer {
  if (!instance) {
    instance = new StartupOptimizer();
  }
  return instance;
}

/**
 * Padrão útil: Defer a execução de uma função
 */
export function defer<T>(fn: () => T, delay: number = 0): Promise<T> {
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve(fn());
    }, delay);
  });
}

/**
 * Padrão útil: Executa função com timeout
 */
export async function executeWithTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  timeoutError: Error
): Promise<T> {
  let timeoutId: NodeJS.Timeout;

  return Promise.race([
    promise,
    new Promise<T>((_resolve, reject) => {
      timeoutId = setTimeout(() => reject(timeoutError), timeoutMs);
    }),
  ]).finally(() => clearTimeout(timeoutId));
}
