import { Controller, Post, Get, Body, HttpCode, HttpStatus, Ip, BadRequestException } from '@nestjs/common';
import { BackupService } from './backup.service';
import { BackupAccessService } from './backup-access.service';
import { LoggerService } from '../common/logger/logger.service';
import { RestoreBackupSchema } from '../common/validators/schemas';

/**
 * Controller de Backup - APLICAÇÃO LOCAL SEM AUTENTICAÇÃO
 * 
 * Todos os endpoints em /backup são públicos
 * Segurança: apenas acessível localmente (aplicação Electron desktop)
 * NUNCA expor esses endpoints em rede pública sem autenticação adequada
 */
@Controller('backup')
export class BackupController {
  constructor(
    private readonly backupService: BackupService,
    private readonly backupAccess: BackupAccessService,
    private readonly logger: LoggerService,
  ) {}
  /**
   * Criar backup manual (sem autenticação - para Electron local)
   * 
   * POST /backup/manual
   * 
   * @param ipAddress - IP do cliente (injetado automaticamente)
   */
  @Post('manual')
  @HttpCode(HttpStatus.OK)
  async createManualBackup(@Ip() ipAddress: string) {
    try {
      // Criar backup sem autenticação (é uma aplicação local)
      const resultado = await this.backupService.realizarBackupManual(ipAddress);

      return {
        success: true,
        message: 'Backup criado com sucesso',
        data: resultado,
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      
      this.logger.error(
        `Erro ao criar backup manual: ${errorMessage}`,
        undefined,
        'BackupController',
      );

      throw error;
    }
  }

  /**
   * Listar backups disponíveis (sem autenticação - para Electron local)
   * 
   * GET /backup/listar
   */
  @Get('listar')
  @HttpCode(HttpStatus.OK)
  async listarBackups() {
    try {
      // Listar backups disponíveis (agora assíncrono)
      const backups = await this.backupService.listarBackups();

      return {
        success: true,
        backups: backups.map((b) => ({
          nome: b.nome,
          dataCriacao: b.dataCriacao,
          dataFormatada: b.dataFormatada,
          tamanho: b.tamanho,
        })),
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      
      this.logger.error(
        `Erro ao listar backups: ${errorMessage}`,
        undefined,
        'BackupController',
      );

      throw error;
    }
  }

  /**
   * Restaurar um backup específico (sem autenticação - para Electron local)
   * 
   * POST /backup/restaurar
   * Body: { nome: "database-backup-DD-MM-YYYYTHH:mm:ss.sqlite" }
   */
  @Post('restaurar')
  @HttpCode(HttpStatus.OK)
  async restaurarBackup(@Body() body: any) {
    try {
      // Validar payload
      const validated = RestoreBackupSchema.parse(body);

      // Restaurar backup
      const resultado = await this.backupService.restaurarBackup(validated.nome);

      return {
        success: true,
        ...resultado,
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      
      this.logger.error(
        `Erro ao restaurar backup: ${errorMessage}`,
        undefined,
        'BackupController',
      );

      throw new BadRequestException(errorMessage);
    }
  }
}
