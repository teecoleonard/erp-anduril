import { spawn, ChildProcess } from 'child_process';
import * as path from 'path';
import * as fs from 'fs';
import { logger } from './logger';
import { validateNodeExecutable, getNodeExecutablePath } from '../utils/node-validator';

export interface BackendManagerOptions {
  isDev: boolean;
  port: number;
  backendPath: string;
}

export class BackendManager {
  private backendProcess: ChildProcess | null = null;
  private options: BackendManagerOptions;
  private isBackendReady: boolean = false;
  private statusCallbacks: ((status: string, message: string, progress?: number) => void)[] = [];

  constructor(options: BackendManagerOptions) {
    this.options = options;
  }

  /**
   * Inicia o processo do backend
   */
  async start(): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        const nodeExecutable = getNodeExecutablePath(this.options.isDev);
        const backendDir = this.options.isDev
          ? path.join(process.cwd(), 'backend')
          : path.join(process.resourcesPath, 'backend');

        const mainJs = this.options.isDev
          ? path.join(backendDir, 'dist', 'main.js')
          : path.join(backendDir, 'dist', 'main.js');

        logger.info(`[Backend] Iniciando com Node.js: ${nodeExecutable}`);
        logger.info(`[Backend] Diretório: ${backendDir}`);
        logger.info(`[Backend] Main: ${mainJs}`);

        // Validar que o backend compilado existe
        if (!fs.existsSync(mainJs)) {
          throw new Error(`Backend não compilado: ${mainJs}`);
        }

        // Validar Node.js
        const validation = validateNodeExecutable(nodeExecutable);
        if (!validation.valid) {
          throw new Error(`Node.js inválido: ${validation.error}`);
        }

        this.emitStatus('loading', 'Iniciando backend...');

        // Iniciar o processo
        this.backendProcess = spawn(nodeExecutable, [mainJs], {
          cwd: backendDir,
          env: {
            ...process.env,
            NODE_ENV: this.options.isDev ? 'development' : 'production',
            PORT: String(this.options.port),
          },
          stdio: ['ignore', 'pipe', 'pipe'],
        });

        let _startupOutput = '';
        const startupTimeout = setTimeout(() => {
          if (!this.isBackendReady) {
            logger.error('[Backend] Timeout ao iniciar (60s)');
            this.emitStatus('error', 'Backend não iniciou a tempo');
            this.stop();
            reject(new Error('Backend startup timeout'));
          }
        }, 60000); // 60 segundos

        // Fallback: Tenta detectar backend via HTTP após 5 segundos
        const httpPingTimeout = setTimeout(() => {
          if (!this.isBackendReady && this.backendProcess) {
            logger.info('[Backend] Tentando detectar via HTTP ping...');
            this.checkBackendHealth()
              .then(() => {
                if (!this.isBackendReady) {
                  clearTimeout(startupTimeout);
                  this.isBackendReady = true;
                  logger.info('[Backend] Backend detectado via HTTP!');
                  this.emitStatus('ready', 'Backend iniciado com sucesso', 100);
                  resolve();
                }
              })
              .catch((error) => {
                logger.debug(`[Backend] HTTP ping falhou: ${error}`);
              });
          }
        }, 5000); // Tenta após 5 segundos

        // Monitorar stdout
        if (this.backendProcess.stdout) {
          this.backendProcess.stdout.on('data', (data: Buffer) => {
            const output = data.toString();
            _startupOutput += output;
            logger.info(`[Backend] ${output.trim()}`);

            // Detectar quando backend está pronto (keywords mais genéricas)
            const readyIndicators = [
              'Server running',
              'listening on',
              'started',
              '[Nest]',  // NestJS já inicializou
              'Application is running',
              'listen'
            ];
            
            const isReady = readyIndicators.some(indicator => 
              output.toLowerCase().includes(indicator.toLowerCase())
            );
            
            if (isReady && !this.isBackendReady) {
              clearTimeout(startupTimeout);
              clearTimeout(httpPingTimeout);
              this.isBackendReady = true;
              logger.info('[Backend] Backend pronto!');
              this.emitStatus('ready', 'Backend iniciado com sucesso', 100);
              resolve();
            }
          });
        }

        // Monitorar stderr
        if (this.backendProcess.stderr) {
          this.backendProcess.stderr.on('data', (data: Buffer) => {
            const output = data.toString();
            logger.error(`[Backend] ${output.trim()}`);
            this.emitStatus('error', output.trim());
          });
        }

        // Monitorar saída do processo
        this.backendProcess.on('exit', (code: number) => {
          clearTimeout(startupTimeout);
          logger.error(`[Backend] Processo saiu com código ${code}`);
          this.isBackendReady = false;
          this.emitStatus('error', `Backend saiu com código ${code}`);

          if (!this.isBackendReady) {
            reject(new Error(`Backend exit code: ${code}`));
          }
        });

        this.backendProcess.on('error', (error: Error) => {
          clearTimeout(startupTimeout);
          logger.error(`[Backend] Erro: ${error.message}`);
          this.emitStatus('error', error.message);
          reject(error);
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        logger.error(`[Backend] Falha ao iniciar: ${message}`);
        this.emitStatus('error', message);
        reject(error);
      }
    });
  }

  /**
   * Para o backend gracefully
   */
  stop(): void {
    if (this.backendProcess) {
      logger.info('[Backend] Parando backend...');

      // Enviar SIGTERM primeiro
      this.backendProcess.kill('SIGTERM');

      // Timeout para SIGKILL se não parar
      const killTimeout = setTimeout(() => {
        if (this.backendProcess) {
          logger.warn('[Backend] Backend não respondeu a SIGTERM, enviando SIGKILL');
          this.backendProcess.kill('SIGKILL');
        }
      }, 5000);

      this.backendProcess.on('exit', () => {
        clearTimeout(killTimeout);
        logger.info('[Backend] Backend parado');
        this.backendProcess = null;
        this.isBackendReady = false;
      });
    }
  }

  /**
   * Verifica se o backend está pronto
   */
  isReady(): boolean {
    return this.isBackendReady;
  }

  /**
   * Verifica saúde do backend via HTTP
   */
  private async checkBackendHealth(): Promise<void> {
    return new Promise((resolve, reject) => {
      const request = require('http').request(
        {
          hostname: 'localhost',
          port: this.options.port,
          path: '/health',
          method: 'GET',
          timeout: 2000,
        },
        (response: any) => {
          // Se receber resposta (qualquer código), considera pronto
          response.on('data', () => {
            // Ignora dados
          });
          response.on('end', () => {
            resolve();
          });
        }
      );

      request.on('error', (error: any) => {
        reject(error);
      });

      request.on('timeout', () => {
        request.destroy();
        reject(new Error('Health check timeout'));
      });

      request.end();
    });
  }

  /**
   * Registra callback para status
   */
  onStatus(callback: (status: string, message: string, progress?: number) => void): () => void {
    this.statusCallbacks.push(callback);
    return () => {
      this.statusCallbacks = this.statusCallbacks.filter((cb) => cb !== callback);
    };
  }

  /**
   * Emite status para todos os listeners
   */
  private emitStatus(status: string, message: string, progress?: number): void {
    this.statusCallbacks.forEach((callback) => {
      try {
        callback(status, message, progress);
      } catch (error) {
        logger.error(`Erro ao chamar callback de status: ${error}`);
      }
    });
  }
}
