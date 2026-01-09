import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  Inject,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { BackupService } from './backup.service';

/**
 * Interceptor que realiza backup automático após operações de escrita no banco
 * Aplica-se apenas a métodos POST, PUT, PATCH e DELETE
 * 
 * IMPORTANTE: Faz backup de forma assíncrona sem bloquear a resposta da requisição
 * Limita backups para evitar excesso de operações (máximo 1 backup por segundo)
 */
@Injectable()
export class BackupInterceptor implements NestInterceptor {
  private lastBackupTime: number = 0;
  private readonly MIN_BACKUP_INTERVAL = 1000; // 1 segundo entre backups

  constructor(
    @Inject(BackupService)
    private readonly backupService: BackupService,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest();
    const method = request.method;
    const url = request.url;

    // Ignorar rotas que não modificam dados críticos
    const ignoredRoutes = ['/database/backup', '/database/change-location'];
    if (ignoredRoutes.some(route => url.includes(route))) {
      return next.handle();
    }

    // Apenas fazer backup para métodos que modificam dados
    const shouldBackup = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method);

    if (!shouldBackup) {
      return next.handle();
    }

    // Executa a operação e depois faz backup
    return next.handle().pipe(
      tap(async () => {
        try {
          // Limitar frequência de backups (máximo 1 por segundo)
          const now = Date.now();
          if (now - this.lastBackupTime < this.MIN_BACKUP_INTERVAL) {
            return; // Pula este backup se foi feito muito recentemente
          }

          // Faz backup de forma assíncrona sem bloquear a resposta
          this.lastBackupTime = now;
          await this.backupService.realizarBackup();
        } catch (error) {
          // Log do erro mas não falha a requisição
          const errorMessage = error instanceof Error ? error.message : String(error);
          console.error(`Erro ao fazer backup automático: ${errorMessage}`);
        }
      }),
    );
  }
}
