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
            logger.error('[Backend] Timeout ao iniciar');
            this.emitStatus('error', 'Backend não iniciou a tempo');
            this.stop();
            reject(new Error('Backend startup timeout'));
          }
        }, 60000); // 60 segundos

        // Monitorar stdout
        if (this.backendProcess.stdout) {
          this.backendProcess.stdout.on('data', (data: Buffer) => {
            const output = data.toString();
            _startupOutput += output;
            logger.info(`[Backend] ${output.trim()}`);

            // Detectar quando backend está pronto
            if (
              output.includes('Server running') ||
              output.includes('listening on') ||
              output.includes('started')
            ) {
              if (!this.isBackendReady) {
                clearTimeout(startupTimeout);
                this.isBackendReady = true;
                logger.info('[Backend] Backend pronto!');
                this.emitStatus('ready', 'Backend iniciado com sucesso', 100);
                resolve();
              }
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
