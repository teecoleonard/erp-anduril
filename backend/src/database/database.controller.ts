import {
  Controller,
  Get,
  Post,
  Body,
  HttpCode,
  HttpStatus,
  BadRequestException,
  Inject,
  forwardRef,
} from '@nestjs/common';
import { DatabaseService } from './database.service';
import { BackupService } from '../backup/backup.service';
import { LoggerService } from '../common/logger/logger.service';
import * as fs from 'fs';
import * as path from 'path';

interface DatabaseInfo {
  path: string;
  size: number;
  lastModified: Date;
  backupsDir: string;
}

interface ChangeDatabaseLocationDto {
  newPath: string;
}

@Controller('database')
export class DatabaseController {
  constructor(
    private readonly databaseService: DatabaseService,
    @Inject(forwardRef(() => BackupService))
    private readonly backupService: BackupService,
    private readonly logger: LoggerService,
  ) {}

  /**
   * Obtém informações sobre o banco de dados atual
   */
  @Get('info')
  getDatabaseInfo(): DatabaseInfo {
    const dbPath = this.databaseService.getDbPath();
    const backupsDir = this.backupService.getBackupsDir();

    if (!fs.existsSync(dbPath)) {
      throw new BadRequestException('Arquivo do banco de dados não encontrado');
    }

    const stats = fs.statSync(dbPath);

    return {
      path: dbPath,
      size: stats.size,
      lastModified: stats.mtime,
      backupsDir,
    };
  }

  /**
   * Lista todos os backups disponíveis
   */
  @Get('backups')
  listBackups() {
    return this.backupService.listarBackups();
  }

  /**
   * Cria um backup manual
   */
  @Post('backup')
  @HttpCode(HttpStatus.CREATED)
  async createBackup() {
    try {
      const backupPath = await this.backupService.realizarBackup();
      const stats = fs.statSync(backupPath);
      return {
        message: 'Backup criado com sucesso',
        path: backupPath,
        size: stats.size,
        createdAt: stats.mtime,
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      throw new BadRequestException(`Erro ao criar backup: ${errorMessage}`);
    }
  }

  /**
   * Altera a localização do banco de dados
   * IMPORTANTE: Esta operação requer reinicialização do backend
   */
  @Post('change-location')
  @HttpCode(HttpStatus.OK)
  async changeLocation(@Body() dto: ChangeDatabaseLocationDto) {
    const { newPath } = dto;

    if (!newPath || typeof newPath !== 'string') {
      throw new BadRequestException('Caminho inválido');
    }

    // Validar se o caminho é válido
    const normalizedPath = path.normalize(newPath);
    const dir = path.dirname(normalizedPath);

    // Verificar se o diretório existe ou pode ser criado
    if (!fs.existsSync(dir)) {
      try {
        fs.mkdirSync(dir, { recursive: true });
      } catch (error) {
        throw new BadRequestException(
          `Não foi possível criar o diretório: ${dir}`,
        );
      }
    }

    const currentDbPath = this.databaseService.getDbPath();

    // Fazer backup antes de mover
    try {
      await this.backupService.realizarBackup();
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      this.logger.warn(
        `Erro ao fazer backup antes de mover banco de dados: ${errorMessage}`,
        'DatabaseController',
      );
    }

    // Mover o arquivo do banco
    try {
      if (fs.existsSync(currentDbPath)) {
        fs.copyFileSync(currentDbPath, normalizedPath);
        // Não remove o arquivo original aqui - deixar para o usuário ou sistema
        // O novo caminho será usado na próxima inicialização
      } else {
        // Se o arquivo não existe, apenas cria um novo banco vazio
        // O DatabaseService criará as tabelas na próxima inicialização
      }

      // Salvar o novo caminho em um arquivo de configuração
      const configPath = path.join(
        path.dirname(currentDbPath),
        'database.config.json',
      );
      fs.writeFileSync(
        configPath,
        JSON.stringify({ databasePath: normalizedPath }, null, 2),
      );

      return {
        message: 'Localização do banco de dados alterada com sucesso',
        newPath: normalizedPath,
        note: 'Reinicie o backend para aplicar as alterações',
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      throw new BadRequestException(
        `Erro ao alterar localização do banco: ${errorMessage}`,
      );
    }
  }

  /**
   * Obtém o caminho do diretório de backups
   */
  @Get('backups-dir')
  getBackupsDir() {
    return {
      path: this.backupService.getBackupsDir(),
    };
  }
}
