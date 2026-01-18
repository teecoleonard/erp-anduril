import * as fs from 'fs';
import * as path from 'path';
import { app } from 'electron';

export type LogLevel = 'INFO' | 'WARN' | 'ERROR' | 'DEBUG';

export interface LoggerOptions {
  logDir?: string;
  maxFileSize?: number; // bytes
  maxFiles?: number;
}

export class Logger {
  private logDir: string = '';
  private logFile: string = '';
  private initialized: boolean = false;
  private logBuffer: string[] = [];
  private flushTimer: NodeJS.Timeout | null = null;
  private options: Required<LoggerOptions>;

  constructor(options: LoggerOptions = {}) {
    this.options = {
      logDir: options.logDir || path.join(app.getPath('userData'), 'logs'),
      maxFileSize: options.maxFileSize || 10 * 1024 * 1024, // 10MB
      maxFiles: options.maxFiles || 5,
    };
  }

  /**
   * Inicializa o sistema de logging
   */
  async initialize(): Promise<void> {
    try {
      this.logDir = this.options.logDir;

      // Criar diretório de logs se não existir
      if (!fs.existsSync(this.logDir)) {
        fs.mkdirSync(this.logDir, { recursive: true });
      }

      // Definir arquivo de log com timestamp
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-').split('T')[0];
      this.logFile = path.join(this.logDir, `app-${timestamp}.log`);

      this.initialized = true;
      this.info('Logger inicializado');
    } catch (error) {
      console.error('Erro ao inicializar logger:', error);
      this.initialized = false;
    }
  }

  /**
   * Escreve mensagem no log (assíncrono)
   */
  private async writeLog(message: string): Promise<void> {
    if (!this.initialized || !this.logFile) {
      console.log(message);
      return;
    }

    // Adicionar à fila
    this.logBuffer.push(message);

    // Agendar flush se não houver um já agendado
    if (!this.flushTimer) {
      this.flushTimer = setTimeout(() => {
        this.flushBuffer().catch((error) => {
          console.error('Erro ao fazer flush do buffer:', error);
        });
      }, 1000); // Aguardar 1 segundo para batch múltiplos logs
    }
  }

  /**
   * Faz flush do buffer para arquivo
   */
  private async flushBuffer(): Promise<void> {
    if (this.flushTimer) {
      clearTimeout(this.flushTimer);
      this.flushTimer = null;
    }

    if (this.logBuffer.length === 0 || !this.logFile) {
      return;
    }

    const buffer = this.logBuffer.splice(0);

    try {
      // Verificar e rotacionar arquivo se muito grande
      if (fs.existsSync(this.logFile)) {
        const stat = fs.statSync(this.logFile);
        if (stat.size > this.options.maxFileSize) {
          await this.rotateLogFile();
        }
      }

      // Escrever buffer assincronamente
      await fs.promises.appendFile(this.logFile, buffer.join('\n') + '\n');
    } catch (error) {
      console.error('Erro ao escrever log:', error);
    }
  }

  /**
   * Rotaciona arquivo de log quando atinge tamanho máximo
   */
  private async rotateLogFile(): Promise<void> {
    try {
      const logBaseName = path.basename(this.logFile, '.log');
      let rotatedFile = path.join(this.logDir, `${logBaseName}-1.log`);
      let index = 1;

      // Encontrar próximo índice disponível
      while (fs.existsSync(rotatedFile) && index < this.options.maxFiles) {
        index++;
        rotatedFile = path.join(this.logDir, `${logBaseName}-${index}.log`);
      }

      // Renomear arquivo atual
      if (index < this.options.maxFiles) {
        await fs.promises.rename(this.logFile, rotatedFile);
      } else {
        // Deletar arquivo mais antigo se atingiu limite
        await fs.promises.unlink(this.logFile);
      }
    } catch (error) {
      console.error('Erro ao rotacionar log:', error);
    }
  }

  /**
   * Log de info
   */
  info(message: string): void {
    const formatted = this.formatLog('INFO' as LogLevel, message);
    console.log(formatted);
    this.writeLog(formatted).catch((error) => {
      console.error('Erro ao escrever log:', error);
    });
  }

  /**
   * Log de aviso
   */
  warn(message: string): void {
    const formatted = this.formatLog('WARN' as LogLevel, message);
    console.warn(formatted);
    this.writeLog(formatted).catch((error) => {
      console.error('Erro ao escrever log:', error);
    });
  }

  /**
   * Log de erro
   */
  error(message: string): void {
    const formatted = this.formatLog('ERROR' as LogLevel, message);
    console.error(formatted);
    this.writeLog(formatted).catch((error) => {
      console.error('Erro ao escrever log:', error);
    });
  }

  /**
   * Log de debug
   */
  debug(message: string): void {
    const formatted = this.formatLog('DEBUG' as LogLevel, message);
    if (process.env.DEBUG) {
      console.debug(formatted);
    }
    this.writeLog(formatted).catch((error) => {
      console.error('Erro ao escrever log:', error);
    });
  }

  /**
   * Formata mensagem de log
   */
  private formatLog(level: LogLevel, message: string): string {
    const timestamp = new Date().toISOString();
    return `[${timestamp}] [${level}] ${message}`;
  }

  /**
   * Aguarda flush final de todas as mensagens
   */
  async flush(): Promise<void> {
    return new Promise((resolve) => {
      const checkFlush = setInterval(() => {
        if (this.logBuffer.length === 0) {
          clearInterval(checkFlush);
          resolve();
        }
      }, 100);
    });
  }
}

// Exportar instância singleton
export const logger = new Logger();
