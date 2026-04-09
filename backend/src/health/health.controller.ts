import { Controller, Get } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';

@Controller('health')
export class HealthController {
  constructor(private readonly databaseService: DatabaseService) {}

  @Get()
  check() {
    // Verifica conexão com o banco SQLite
    const db = this.databaseService.getDb();
    const row = db.prepare('SELECT 1 as ok').get() as { ok: number };

    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
      database: row?.ok === 1 ? 'connected' : 'error',
      environment: process.env.NODE_ENV ?? 'unknown',
    };
  }
}
