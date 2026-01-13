import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  Inject,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { ExportacaoService } from './exportacao.service';
import { LoggerService } from '../common/logger/logger.service';

/**
 * Interceptor que atualiza arquivos Excel automaticamente após operações de escrita no banco
 * Aplica-se apenas a métodos POST, PUT, PATCH e DELETE
 * 
 * IMPORTANTE: Atualiza arquivos de forma assíncrona sem bloquear a resposta da requisição
 * Limita atualizações para evitar excesso de operações (máximo 1 atualização por segundo)
 */
@Injectable()
export class ExportacaoInterceptor implements NestInterceptor {
  private lastUpdateTime: number = 0;
  private readonly MIN_UPDATE_INTERVAL = 1000; // 1 segundo entre atualizações

  constructor(
    @Inject(ExportacaoService)
    private readonly exportacaoService: ExportacaoService,
    @Inject(LoggerService)
    private readonly logger: LoggerService,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest();
    const method = request.method;
    const url = request.url;

    // Ignorar rotas que não modificam dados relevantes para exportação
    const ignoredRoutes = [
      '/config/exportacao-pasta',
      '/database/backup',
      '/database/change-location',
      '/exportacao/',
    ];
    if (ignoredRoutes.some(route => url.includes(route))) {
      return next.handle();
    }

    // Apenas atualizar para métodos que modificam dados
    const shouldUpdate = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method);

    if (!shouldUpdate) {
      return next.handle();
    }

    // Executa a operação e depois atualiza arquivos Excel
    return next.handle().pipe(
      tap(async () => {
        try {
          // Limitar frequência de atualizações (máximo 1 por segundo)
          const now = Date.now();
          if (now - this.lastUpdateTime < this.MIN_UPDATE_INTERVAL) {
            return; // Pula esta atualização se foi feita muito recentemente
          }

          // Atualiza arquivos de forma assíncrona sem bloquear a resposta
          this.lastUpdateTime = now;
          await this.exportacaoService.exportarTodosAutomaticamente();
        } catch (error) {
          // Log do erro mas não falha a requisição
          const errorMessage = error instanceof Error ? error.message : String(error);
          this.logger.error(
            `Erro ao atualizar arquivos Excel automaticamente: ${errorMessage}`,
            'ExportacaoInterceptor',
          );
        }
      }),
    );
  }
}
