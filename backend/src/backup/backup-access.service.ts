import { Injectable, UnauthorizedException, ForbiddenException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { LoggerService } from '../common/logger/logger.service';

/**
 * Serviço de controle de acesso para operações de backup
 * 
 * Responsabilidades:
 * - Validar senha para acesso a backup manual
 * - Gerar auditoria de operações
 * - Registrar tentativas não autorizadas
 * - Rastreamento de quem faz backup e quando
 */
@Injectable()
export class BackupAccessService {
  private readonly adminPassword: string;
  private readonly allowDirectAccess: boolean;
  private readonly backupLog: Array<{ timestamp: Date; type: string; status: string; ip?: string; reason?: string }> = [];

  constructor(
    private readonly config: ConfigService,
    private readonly logger: LoggerService,
  ) {
    // Nota: BACKUP_ADMIN_PASSWORD não é mais usado, pois o backup manual não requer senha
    // (aplicação local Electron sem autenticação)
    this.adminPassword = this.config.get<string>('BACKUP_ADMIN_PASSWORD') || 'changeme';
    this.allowDirectAccess = this.config.get<string>('BACKUP_ALLOW_DIRECT_ACCESS') === 'true';

    if (this.allowDirectAccess) {
      this.logger.warn(
        '⚠️ MODO DE DESENVOLVIMENTO ATIVO: BACKUP_ALLOW_DIRECT_ACCESS=true. Nunca use em produção!',
        'BackupAccessService',
      );
    }

    // Removido alerta sobre BACKUP_ADMIN_PASSWORD pois não é mais usado
    // O backup manual não requer senha (aplicação local)
  }

  /**
   * Validar acesso para backup manual via API Admin
   * 
   * @param providedPassword - Senha fornecida na requisição
   * @param ipAddress - IP do cliente (para auditoria)
   * @throws UnauthorizedException se senha for inválida
   */
  validateAdminPassword(providedPassword?: string, ipAddress?: string): void {
    // Em modo desenvolvimento, permitir tudo
    if (this.allowDirectAccess) {
      this.audit('manual', 'authorized', ipAddress, 'MODO DEV ATIVO');
      return;
    }

    // Validar senha
    if (!providedPassword || providedPassword !== this.adminPassword) {
      this.audit('manual', 'denied', ipAddress, 'SENHA INVÁLIDA');

      this.logger.error(
        `❌ Tentativa BLOQUEADA de backup manual com senha inválida de ${ipAddress || 'IP desconhecido'}`,
        undefined,
        'BackupAccessService',
      );

      throw new UnauthorizedException(
        'Senha de backup inválida. Acesso negado.',
      );
    }

    this.audit('manual', 'authorized', ipAddress, 'SENHA CORRETA');
    this.logger.log(
      `✓ Acesso autorizado para backup manual de ${ipAddress || 'IP desconhecido'}`,
      'BackupAccessService',
    );
  }

  /**
   * Registra uma operação de backup para auditoria
   * 
   * @param type - Tipo de backup: 'manual' | 'critical' | 'scheduled' | 'restore' | 'startup'
   * @param status - Status da operação: 'authorized' | 'denied' | 'success' | 'failed'
   * @param ipAddress - IP do cliente (opcional)
   * @param reason - Motivo adicional (optional)
   */
  audit(
    type: 'manual' | 'critical' | 'scheduled' | 'restore' | 'startup',
    status: 'authorized' | 'denied' | 'success' | 'failed',
    ipAddress?: string,
    reason?: string,
  ): void {
    const auditEntry = {
      timestamp: new Date(),
      type,
      status,
      ip: ipAddress,
      reason,
    };

    this.backupLog.push(auditEntry);

    // Manter apenas últimas 1000 operações em memória
    if (this.backupLog.length > 1000) {
      this.backupLog.shift();
    }

    // Formatar mensagem
    const message =
      `[AUDITORIA BACKUP] Tipo: ${type} | Status: ${status}` +
      (ipAddress ? ` | IP: ${ipAddress}` : '') +
      (reason ? ` | Motivo: ${reason}` : '');

    // Log apropriado baseado no status
    if (status === 'denied') {
      this.logger.warn(message, 'BackupAccessService');
    } else if (status === 'failed') {
      this.logger.error(message, undefined, 'BackupAccessService');
    } else {
      this.logger.log(message, 'BackupAccessService');
    }
  }

  /**
   * Obter histórico de auditoria (últimas N operações)
   * 
   * @param limit - Quantidade de registros a retornar (padrão: 50)
   * @returns Array de operações auditadas
   */
  getAuditHistory(limit: number = 50) {
    return this.backupLog.slice(-limit).reverse();
  }

  /**
   * Limpar histórico de auditoria
   * Útil para testes, não recomendado em produção
   */
  clearAuditHistory(): void {
    this.backupLog.length = 0;
    this.logger.log('Histórico de auditoria de backup limpado', 'BackupAccessService');
  }

  /**
   * Obter estatísticas de uso de backup
   */
  getBackupStats() {
    const totalOperations = this.backupLog.length;
    const successCount = this.backupLog.filter((e) => e.status === 'success').length;
    const failedCount = this.backupLog.filter((e) => e.status === 'failed').length;
    const deniedCount = this.backupLog.filter((e) => e.status === 'denied').length;

    const byType = {
      manual: this.backupLog.filter((e) => e.type === 'manual').length,
      critical: this.backupLog.filter((e) => e.type === 'critical').length,
      scheduled: this.backupLog.filter((e) => e.type === 'scheduled').length,
    };

    return {
      totalOperations,
      successCount,
      failedCount,
      deniedCount,
      byType,
      successRate: totalOperations > 0 ? ((successCount / totalOperations) * 100).toFixed(2) + '%' : 'N/A',
    };
  }
}
