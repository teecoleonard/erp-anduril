/**
 * Gerenciador de Notificações Desktop do Electron
 * Fornece feedback visual para o usuário sobre eventos importantes
 *
 * Implementado conforme recomendação de UX (Fase 2)
 */

import { Notification } from 'electron';
import { logger } from './logger';

export type NotificationType = 'info' | 'success' | 'warning' | 'error';

export interface NotificationOptions {
  title: string;
  body: string;
  icon?: string;
  type?: NotificationType;
  silent?: boolean;
  urgency?: 'critical' | 'normal' | 'low';
  actions?: Array<{ type: 'button'; text: string }>;
}

export class NotificationManager {
  private isSupported: boolean = false;

  constructor() {
    // Electron Notification só funciona em algumas plataformas
    // Windows: suporta
    // macOS: suporta
    // Linux: suporta (dependendo do gerenciador de janelas)
    this.isSupported = Notification.isSupported();

    if (this.isSupported) {
      logger.info('[Notifications] Sistema de notificações suportado');
    } else {
      logger.warn('[Notifications] Sistema de notificações não suportado nesta plataforma');
    }
  }

  /**
   * Mostra uma notificação desktop
   */
  notify(options: NotificationOptions): void {
    if (!this.isSupported) {
      logger.info(`[Notifications] Fallback para console: ${options.title}`);
      return;
    }

    try {
      const notification = new Notification({
        title: options.title,
        body: options.body,
        icon: options.icon,
        silent: options.silent ?? false,
        urgency: options.urgency ?? 'normal',
        actions: options.actions,
      });

      notification.on('click', () => {
        logger.info(`[Notifications] Notificação clicada: ${options.title}`);
      });

      notification.on('close', () => {
        logger.info(`[Notifications] Notificação fechada: ${options.title}`);
      });

      notification.show();
      logger.info(`[Notifications] Notificação enviada: ${options.title}`);
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      logger.error(`[Notifications] Erro ao mostrar notificação: ${msg}`);
    }
  }

  /**
   * Notificação de sucesso (ex: arquivo exportado)
   */
  success(title: string, body: string): void {
    this.notify({
      title,
      body,
      type: 'success',
      icon: undefined, // Poderia ser um ícone de sucesso
    });
  }

  /**
   * Notificação de erro (ex: falha na exportação)
   */
  error(title: string, body: string): void {
    this.notify({
      title,
      body,
      type: 'error',
      urgency: 'critical',
    });
  }

  /**
   * Notificação de aviso (ex: backup iniciado)
   */
  warning(title: string, body: string): void {
    this.notify({
      title,
      body,
      type: 'warning',
      urgency: 'normal',
    });
  }

  /**
   * Notificação de informação (ex: sync completo)
   */
  info(title: string, body: string): void {
    this.notify({
      title,
      body,
      type: 'info',
      urgency: 'low',
    });
  }

  /**
   * Notificação para backup concluído
   */
  notifyBackupComplete(filename: string): void {
    this.success('Backup Concluído', `Backup salvo em: ${filename}`);
  }

  /**
   * Notificação para exportação concluída
   */
  notifyExportComplete(filename: string): void {
    this.success('Exportação Concluída', `Arquivo salvo em: ${filename}`);
  }

  /**
   * Notificação para erro de exportação
   */
  notifyExportError(error: string): void {
    this.error('Erro na Exportação', `Não foi possível exportar: ${error}`);
  }

  /**
   * Notificação para backend iniciando
   */
  notifyBackendStarting(): void {
    this.info('Inicializando', 'Iniciando componentes do aplicativo...');
  }

  /**
   * Notificação para backend pronto
   */
  notifyBackendReady(): void {
    this.success('Pronto', 'Aplicativo inicializado com sucesso');
  }

  /**
   * Notificação para backend com erro
   */
  notifyBackendError(error: string): void {
    this.error('Erro ao Inicializar', `Falha ao iniciar aplicativo: ${error}`);
  }

  /**
   * Verifica se notificações são suportadas
   */
  isNotificationSupported(): boolean {
    return this.isSupported;
  }
}

// Instância singleton
let instance: NotificationManager | null = null;

export function getNotificationManager(): NotificationManager {
  if (!instance) {
    instance = new NotificationManager();
  }
  return instance;
}
