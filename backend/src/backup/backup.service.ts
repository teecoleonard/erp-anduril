import { Injectable, Inject } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { DatabaseService } from '../database/database.service';
import { LoggerService } from '../common/logger/logger.service';

@Injectable()
export class BackupService {
  private readonly backupsDir: string;

  constructor(
    @Inject(DatabaseService)
    private readonly databaseService: DatabaseService,
    @Inject(LoggerService)
    private readonly logger: LoggerService,
  ) {
    // Define diretório de backups
    this.backupsDir = process.env.NODE_ENV === 'production'
      ? path.join(os.homedir(), 'AppData', 'Roaming', 'erp-anduril', 'backups')
      : path.join(process.cwd(), 'backups');

    // Garante que o diretório de backups existe
    if (!fs.existsSync(this.backupsDir)) {
      fs.mkdirSync(this.backupsDir, { recursive: true });
      this.logger.log(`Diretório de backups criado: ${this.backupsDir}`, 'BackupService');
    }
  }

  /**
   * Executa backup diário automaticamente às 2h da manhã
   */
  @Cron('0 2 * * *', {
    name: 'backup-diario',
    timeZone: 'America/Sao_Paulo',
  })
  async backupDiario(): Promise<void> {
    this.logger.log('Iniciando backup diário automático', 'BackupService');
    try {
      await this.realizarBackup();
      await this.limparBackupsAntigos(7); // Manter apenas os 7 mais recentes
      this.logger.log('Backup diário concluído com sucesso', 'BackupService');
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      const errorStack = error instanceof Error ? error.stack : undefined;
      this.logger.error(
        `Erro ao executar backup diário: ${errorMessage}`,
        errorStack,
        'BackupService',
      );
    }
  }

  /**
   * Executa backup manual antes de operações críticas
   * Exemplo: antes de gerar CNAB, importar retorno, etc.
   */
  async backupAntesOperacaoCritica(): Promise<string> {
    this.logger.log('Iniciando backup antes de operação crítica', 'BackupService');
    try {
      const backupPath = await this.realizarBackup();
      this.logger.log(`Backup crítico criado: ${backupPath}`, 'BackupService');
      return backupPath;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      const errorStack = error instanceof Error ? error.stack : undefined;
      this.logger.error(
        `Erro ao executar backup crítico: ${errorMessage}`,
        errorStack,
        'BackupService',
      );
      throw error;
    }
  }

  /**
   * Realiza o backup do banco de dados
   * @returns Caminho do arquivo de backup criado
   */
  private async realizarBackup(): Promise<string> {
    const dbPath = this.databaseService.getDbPath();

    // Verifica se o arquivo do banco existe
    if (!fs.existsSync(dbPath)) {
      throw new Error(`Arquivo do banco de dados não encontrado: ${dbPath}`);
    }

    // Gera nome do arquivo de backup com timestamp
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, -5);
    const backupFileName = `database-backup-${timestamp}.sqlite`;
    const backupPath = path.join(this.backupsDir, backupFileName);

    // Copia o arquivo do banco para o diretório de backups
    fs.copyFileSync(dbPath, backupPath);

    // Obtém informações do arquivo para log
    const stats = fs.statSync(backupPath);
    const fileSizeMB = (stats.size / (1024 * 1024)).toFixed(2);

    this.logger.log(
      `Backup criado: ${backupFileName} (${fileSizeMB} MB)`,
      'BackupService',
    );

    return backupPath;
  }

  /**
   * Limpa backups antigos, mantendo apenas os mais recentes
   * @param quantidadeManter Número de backups a manter (padrão: 7)
   */
  async limparBackupsAntigos(quantidadeManter: number = 7): Promise<void> {
    try {
      // Lista todos os arquivos de backup no diretório
      const arquivos = fs.readdirSync(this.backupsDir)
        .filter((arquivo) => arquivo.startsWith('database-backup-') && arquivo.endsWith('.sqlite'))
        .map((arquivo) => {
          const arquivoPath = path.join(this.backupsDir, arquivo);
          const stats = fs.statSync(arquivoPath);
          return {
            nome: arquivo,
            caminho: arquivoPath,
            dataModificacao: stats.mtime,
          };
        });

      // Ordena por data de modificação (mais recentes primeiro)
      arquivos.sort((a, b) => b.dataModificacao.getTime() - a.dataModificacao.getTime());

      // Se há mais backups do que o permitido, remove os mais antigos
      if (arquivos.length > quantidadeManter) {
        const backupsParaRemover = arquivos.slice(quantidadeManter);
        let removidos = 0;

        for (const backup of backupsParaRemover) {
          try {
            fs.unlinkSync(backup.caminho);
            removidos++;
            this.logger.log(`Backup antigo removido: ${backup.nome}`, 'BackupService');
          } catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            this.logger.warn(
              `Erro ao remover backup ${backup.nome}: ${errorMessage}`,
              'BackupService',
            );
          }
        }

        this.logger.log(
          `${removidos} backup(s) antigo(s) removido(s). Mantidos ${quantidadeManter} backup(s) mais recente(s)`,
          'BackupService',
        );
      } else {
        this.logger.log(
          `${arquivos.length} backup(s) encontrado(s). Nenhum backup removido.`,
          'BackupService',
        );
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      const errorStack = error instanceof Error ? error.stack : undefined;
      this.logger.error(
        `Erro ao limpar backups antigos: ${errorMessage}`,
        errorStack,
        'BackupService',
      );
      throw error;
    }
  }

  /**
   * Lista todos os backups disponíveis
   * @returns Array com informações dos backups
   */
  listarBackups(): Array<{ nome: string; caminho: string; dataModificacao: Date; tamanho: number }> {
    try {
      const arquivos = fs.readdirSync(this.backupsDir)
        .filter((arquivo) => arquivo.startsWith('database-backup-') && arquivo.endsWith('.sqlite'))
        .map((arquivo) => {
          const arquivoPath = path.join(this.backupsDir, arquivo);
          const stats = fs.statSync(arquivoPath);
          return {
            nome: arquivo,
            caminho: arquivoPath,
            dataModificacao: stats.mtime,
            tamanho: stats.size,
          };
        });

      // Ordena por data de modificação (mais recentes primeiro)
      arquivos.sort((a, b) => b.dataModificacao.getTime() - a.dataModificacao.getTime());

      return arquivos;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      const errorStack = error instanceof Error ? error.stack : undefined;
      this.logger.error(
        `Erro ao listar backups: ${errorMessage}`,
        errorStack,
        'BackupService',
      );
      return [];
    }
  }

  /**
   * Obtém o diretório de backups
   */
  getBackupsDir(): string {
    return this.backupsDir;
  }
}

