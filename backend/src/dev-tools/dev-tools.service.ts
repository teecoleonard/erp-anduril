import { Injectable } from '@nestjs/common';
import { LogEntry, LoggerService, LogSource } from '../common/logger/logger.service';
import { DevConsoleBufferService } from './dev-console-buffer.service';

export type DevLogSource = LogSource | 'stdout' | 'all';

@Injectable()
export class DevToolsService {
  constructor(
    private readonly loggerService: LoggerService,
    private readonly devConsoleBufferService: DevConsoleBufferService,
  ) {}

  listarLogs(limit: number = 200, source: DevLogSource = 'all'): {
    logs: LogEntry[];
    source: DevLogSource;
    limit: number;
    total: number;
    logsDir: string;
  } {
    const safeLimit = Math.min(Math.max(Number(limit) || 200, 1), 1000);
    const logs = this.carregarLogs(safeLimit, source);

    return {
      logs,
      source,
      limit: safeLimit,
      total: logs.length,
      logsDir: this.loggerService.getLogsDir(),
    };
  }

  private carregarLogs(limit: number, source: DevLogSource): LogEntry[] {
    if (source === 'stdout') {
      return this.devConsoleBufferService.listarRecentes(limit);
    }

    if (source === 'combined' || source === 'error') {
      return this.loggerService
        .readRecentLogs(limit, source)
        .map((entry) => ({ ...entry, source: `${source}.log`, origin: entry.origin ?? 'file' }));
    }

    const fromFile = this.loggerService
      .readRecentLogs(limit, 'combined')
      .map((entry) => ({ ...entry, source: 'combined.log', origin: entry.origin ?? 'file' }));
    const fromStdout = this.devConsoleBufferService.listarRecentes(limit);

    const merged = [...fromFile, ...fromStdout].sort((a, b) => {
      const timeA = a.timestamp ? new Date(a.timestamp).getTime() : 0;
      const timeB = b.timestamp ? new Date(b.timestamp).getTime() : 0;
      return timeA - timeB;
    });

    return merged.slice(-limit);
  }
}
