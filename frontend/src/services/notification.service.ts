/**
 * Notification Service
 * 
 * Serviço centralizado para exibir notificações ao usuário.
 * Substitui console.error, console.log e alerts por um sistema de notificação consistente.
 * 
 * NOTA: Este é um serviço básico com alert/console.
 * Em produção, considere integrar com uma biblioteca de toast como:
 * - react-toastify
 * - react-hot-toast
 * - @mantine/notifications
 */

export type NotificationType = 'success' | 'error' | 'warning' | 'info';

interface Notification {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  duration?: number; // ms, 0 = indefinido
  timestamp: Date;
}

class NotificationService {
  private notifications: Map<string, Notification> = new Map();
  private listeners: Set<(notification: Notification) => void> = new Set();
  private counter = 0;

  /**
   * Adiciona listener para novas notificações
   * Útil para componentes que querem exibir notificações em real-time
   */
  subscribe(listener: (notification: Notification) => void): () => void {
    this.listeners.add(listener);
    // Retorna função para desinscrever
    return () => this.listeners.delete(listener);
  }

  /**
   * Emit notificação para todos os listeners
   */
  private emit(notification: Notification): void {
    this.notifications.set(notification.id, notification);
    this.listeners.forEach(listener => listener(notification));
  }

  /**
   * Success notification
   */
  success(title: string, message?: string, duration = 4000): string {
    const id = this.generateId();
    const notification: Notification = {
      id,
      type: 'success',
      title,
      message: message || '',
      duration,
      timestamp: new Date(),
    };
    this.emit(notification);
    
    // Auto-remove após duração
    if (duration > 0) {
      setTimeout(() => this.dismiss(id), duration);
    }

    console.log(`[SUCCESS] ${title}: ${message || ''}`);
    return id;
  }

  /**
   * Error notification
   */
  error(title: string, message?: string, duration = 6000): string {
    const id = this.generateId();
    const notification: Notification = {
      id,
      type: 'error',
      title,
      message: message || '',
      duration,
      timestamp: new Date(),
    };
    this.emit(notification);

    if (duration > 0) {
      setTimeout(() => this.dismiss(id), duration);
    }

    console.error(`[ERROR] ${title}: ${message || ''}`);
    return id;
  }

  /**
   * Warning notification
   */
  warning(title: string, message?: string, duration = 5000): string {
    const id = this.generateId();
    const notification: Notification = {
      id,
      type: 'warning',
      title,
      message: message || '',
      duration,
      timestamp: new Date(),
    };
    this.emit(notification);

    if (duration > 0) {
      setTimeout(() => this.dismiss(id), duration);
    }

    console.warn(`[WARNING] ${title}: ${message || ''}`);
    return id;
  }

  /**
   * Info notification
   */
  info(title: string, message?: string, duration = 4000): string {
    const id = this.generateId();
    const notification: Notification = {
      id,
      type: 'info',
      title,
      message: message || '',
      duration,
      timestamp: new Date(),
    };
    this.emit(notification);

    if (duration > 0) {
      setTimeout(() => this.dismiss(id), duration);
    }

    console.info(`[INFO] ${title}: ${message || ''}`);
    return id;
  }

  /**
   * Dismiss notificação por ID
   */
  dismiss(id: string): void {
    this.notifications.delete(id);
  }

  /**
   * Dismiss todas as notificações
   */
  dismissAll(): void {
    this.notifications.clear();
  }

  /**
   * Get todas as notificações ativas
   */
  getAll(): Notification[] {
    return Array.from(this.notifications.values());
  }

  /**
   * Generate único ID para notificação
   */
  private generateId(): string {
    return `notification-${this.counter++}-${Date.now()}`;
  }

  /**
   * Método auxiliar para extrair mensagem de erro de resposta HTTP
   * Comum em integrações com axios/fetch
   */
  handleAxiosError(error: any, defaultMessage = 'Erro desconhecido'): string {
    let errorMessage = defaultMessage;

    if (error?.response?.data?.message) {
      if (Array.isArray(error.response.data.message)) {
        errorMessage = error.response.data.message.join(', ');
      } else {
        errorMessage = error.response.data.message;
      }
    } else if (error?.message) {
      errorMessage = error.message;
    }

    return errorMessage;
  }
}

// Singleton instance
export const notificationService = new NotificationService();
export type { Notification };
