import { Injectable, LoggerService as NestLoggerService } from '@nestjs/common';
import * as winston from 'winston';
import * as path from 'path';
import * as fs from 'fs';
import * as os from 'os';

@Injectable()
export class LoggerService implements NestLoggerService {
  private logger: winston.Logger;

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
}

