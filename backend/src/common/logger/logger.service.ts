import { Injectable, LoggerService as NestLoggerService } from '@nestjs/common';
import * as winston from 'winston';
import * as path from 'path';
import * as fs from 'fs';
import * as os from 'os';

export type LogSource = 'combined' | 'error';

export interface LogEntry {
  timestamp: string | null;
  level: string;
  message: string;
  context?: string;
  trace?: string;
  stack?: string;
  raw: string;
  origin?: 'file' | 'stdout';
  source?: string;
}

@Injectable()
export class LoggerService implements NestLoggerService {
  private logger: winston.Logger;
  private readonly logsDir: string;

  constructor() {
    // Determinar diretório de logs
    // Em produção, usar AppData (não temos permissão em Program Files)
    // Em desenvolvimento, usar project/logs
    let logsDir: string;

    if (process.env.NODE_ENV === 'production' || process.platform === 'win32') {
      // No Windows, usar AppData\Roaming para evitar problemas de permissão
      const appDataPath = process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming');
      logsDir = path.join(appDataPath, 'erp-anduril-electron', 'backend-logs');
    } else {
      // Em desenvolvimento, usar a pasta do projeto
      logsDir = path.join(process.cwd(), 'logs');
    }
    this.logsDir = logsDir;

    // Criar diretório de logs se não existir
    try {
      if (!fs.existsSync(logsDir)) {
        fs.mkdirSync(logsDir, { recursive: true });
      }
    } catch (error) {
      // Se falhar ao criar (permissão), apenas registrar e continuar
      console.warn(`Aviso: Não foi possível criar diretório de logs em ${logsDir}. Logs só aparecerão no console.`);
    }

    // Configurar formato JSON com timestamp e stack traces
    const logFormat = winston.format.combine(
      winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
      winston.format.errors({ stack: true }),
      winston.format.json(),
    );

    // Configurar formato para console (mais legível em desenvolvimento)
    const consoleFormat = winston.format.combine(
      winston.format.colorize(),
      winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
      winston.format.printf(({ timestamp, level, message, ...meta }) => {
        let log = `${timestamp} [${level}]: ${message}`;
        if (Object.keys(meta).length > 0) {
          log += ` ${JSON.stringify(meta)}`;
        }
        return log;
      }),
    );

    // Configurar transports
    const transports: winston.transport[] = [
      // Arquivo de erros (apenas erros)
      new winston.transports.File({
        filename: path.join(logsDir, 'error.log'),
        level: 'error',
        format: logFormat,
        maxsize: 5242880, // 5MB
        maxFiles: 5,
      }),
      // Arquivo combinado (todos os logs)
      new winston.transports.File({
        filename: path.join(logsDir, 'combined.log'),
        format: logFormat,
        maxsize: 5242880, // 5MB
        maxFiles: 5,
      }),
    ];

    // Em desenvolvimento, adicionar transporte para console
    if (process.env.NODE_ENV !== 'production') {
      transports.push(
        new winston.transports.Console({
          format: consoleFormat,
          level: 'debug',
        }),
      );
    }

    // Criar instância do logger
    this.logger = winston.createLogger({
      level: process.env.LOG_LEVEL || 'info',
      format: logFormat,
      transports,
      // Não sair do processo em caso de erro
      exitOnError: false,
    });
  }

  /**
   * Log de nível info
   */
  log(message: string, context?: string) {
    this.logger.info(message, { context });
  }

  /**
   * Log de nível error
   */
  error(message: string, trace?: string, context?: string) {
    this.logger.error(message, {
      trace,
      context,
      stack: trace,
    });
  }

  /**
   * Log de nível warn
   */
  warn(message: string, context?: string) {
    this.logger.warn(message, { context });
  }

  /**
   * Log de nível debug
   */
  debug(message: string, context?: string) {
    this.logger.debug(message, { context });
  }

  /**
   * Log de nível verbose
   */
  verbose(message: string, context?: string) {
    this.logger.verbose(message, { context });
  }

  getLogsDir(): string {
    return this.logsDir;
  }

  readRecentLogs(limit: number = 200, source: LogSource = 'combined'): LogEntry[] {
    const safeLimit = Math.min(Math.max(Number(limit) || 200, 1), 1000);
    const fileName = source === 'error' ? 'error.log' : 'combined.log';
    const filePath = path.join(this.logsDir, fileName);

    if (!fs.existsSync(filePath)) {
      return [];
    }

    try {
      const content = fs.readFileSync(filePath, 'utf8');
      const lines = content.split(/\r?\n/).filter((line) => line.trim().length > 0);
      const selectedLines = lines.slice(-safeLimit);

      return selectedLines.map((line) => this.parseLogLine(line));
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      return [
        {
          timestamp: new Date().toISOString(),
          level: 'error',
          message: `Falha ao ler arquivo de logs (${fileName}): ${errorMessage}`,
          context: 'LoggerService',
          raw: `Falha ao ler arquivo de logs (${fileName}): ${errorMessage}`,
          origin: 'file',
          source: fileName,
        },
      ];
    }
  }

  private parseLogLine(rawLine: string): LogEntry {
    try {
      const parsed = JSON.parse(rawLine) as Record<string, unknown>;

      return {
        timestamp: typeof parsed.timestamp === 'string' ? parsed.timestamp : null,
        level: typeof parsed.level === 'string' ? parsed.level : 'info',
        message: typeof parsed.message === 'string' ? parsed.message : rawLine,
        context: typeof parsed.context === 'string' ? parsed.context : undefined,
        trace: typeof parsed.trace === 'string' ? parsed.trace : undefined,
        stack: typeof parsed.stack === 'string' ? parsed.stack : undefined,
        raw: rawLine,
        origin: 'file',
      };
    } catch {
      return {
        timestamp: null,
        level: 'info',
        message: rawLine,
        raw: rawLine,
        origin: 'file',
      };
    }
  }
}

