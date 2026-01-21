import { Injectable } from '@nestjs/common';
import { Subject, Observable } from 'rxjs';
import { map } from 'rxjs/operators';

export interface ExportacaoEvent {
  type: 'success' | 'error';
  message: string;
  timestamp: Date;
  details?: string;
}

/**
 * Gateway para emitir eventos de exportação em tempo real
 * Usa Subject do RxJS para broadcasting de eventos
 */
@Injectable()
export class ExportacaoGateway {
  private eventSubject = new Subject<ExportacaoEvent>();

  /**
   * Emitir evento de sucesso na exportação
   */
  emitSuccess(message: string): void {
    this.eventSubject.next({
      type: 'success',
      message,
      timestamp: new Date(),
    });
  }

  /**
   * Emitir evento de erro na exportação
   */
  emitError(message: string, details?: string): void {
    this.eventSubject.next({
      type: 'error',
      message,
      details,
      timestamp: new Date(),
    });
  }

  /**
   * Obter observable de eventos formatados para SSE
   */
  getEvents(): Observable<MessageEvent> {
    return this.eventSubject.asObservable().pipe(
      map((event: ExportacaoEvent) => {
        return {
          data: event,
        } as MessageEvent;
      }),
    );
  }
}
