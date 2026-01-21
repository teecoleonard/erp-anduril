/**
 * Exportação Events Service
 * 
 * Serviço para escutar eventos de exportação em tempo real via SSE
 */

import { notificationService } from './notification.service';

interface ExportacaoEvent {
  type: 'success' | 'error';
  message: string;
  timestamp: Date;
  details?: string;
}

class ExportacaoEventsService {
  private eventSource: EventSource | null = null;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private reconnectDelay = 3000; // 3 segundos

  /**
   * Conecta ao stream de eventos SSE
   */
  connect(): void {
    if (this.eventSource) {
      console.warn('ExportacaoEvents: Já conectado ao stream de eventos');
      return;
    }

    try {
      // Conectar ao endpoint SSE
      const baseUrl = window.location.hostname === 'localhost' 
        ? 'http://localhost:3000'
        : window.location.origin;
      
      const eventUrl = `${baseUrl}/exportacao/events`;
      console.log('ExportacaoEvents: Conectando a', eventUrl);
      
      this.eventSource = new EventSource(eventUrl);

      this.eventSource.onopen = () => {
        console.log('ExportacaoEvents: Conectado ao stream de eventos');
        this.reconnectAttempts = 0;
      };

      this.eventSource.onmessage = (event) => {
        try {
          const data: ExportacaoEvent = JSON.parse(event.data);
          this.handleEvent(data);
        } catch (error) {
          console.error('ExportacaoEvents: Erro ao processar evento:', error);
        }
      };

      this.eventSource.onerror = (error) => {
        console.error('ExportacaoEvents: Erro na conexão SSE:', error);
        this.handleConnectionError();
      };
    } catch (error) {
      console.error('ExportacaoEvents: Erro ao criar EventSource:', error);
      this.handleConnectionError();
    }
  }

  /**
   * Desconecta do stream de eventos
   */
  disconnect(): void {
    if (this.eventSource) {
      this.eventSource.close();
      this.eventSource = null;
      console.log('ExportacaoEvents: Desconectado do stream de eventos');
    }
  }

  /**
   * Processa evento recebido
   */
  private handleEvent(event: ExportacaoEvent): void {
    console.log('ExportacaoEvents: Evento recebido:', event);

    if (event.type === 'success') {
      notificationService.success('Excel Atualizado', event.message);
    } else if (event.type === 'error') {
      const message = event.details 
        ? `${event.message}\n\n${event.details}`
        : event.message;
      
      notificationService.error('Erro na Atualização do Excel', message);
    }
  }

  /**
   * Trata erros de conexão e tenta reconectar
   */
  private handleConnectionError(): void {
    this.disconnect();

    if (this.reconnectAttempts < this.maxReconnectAttempts) {
      this.reconnectAttempts++;
      console.log(
        `ExportacaoEvents: Tentando reconectar (${this.reconnectAttempts}/${this.maxReconnectAttempts})...`
      );
      
      setTimeout(() => {
        this.connect();
      }, this.reconnectDelay);
    } else {
      console.error(
        'ExportacaoEvents: Número máximo de tentativas de reconexão atingido'
      );
    }
  }
}

// Exportar instância singleton
export const exportacaoEventsService = new ExportacaoEventsService();
