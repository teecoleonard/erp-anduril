import { Injectable, OnModuleInit } from '@nestjs/common';
import * as util from 'util';
import { LogEntry } from '../common/logger/logger.service';

type ConsoleMethod = 'log' | 'info' | 'warn' | 'error' | 'debug';

@Injectable()
export class DevConsoleBufferService implements OnModuleInit {
  private static readonly MAX_ENTRIES = 5000;
  private static patched = false;
  private static readonly entries: LogEntry[] = [];
  private static readonly originalConsole = {
    log: console.log.bind(console),
    info: console.info.bind(console),
    warn: console.warn.bind(console),
    error: console.error.bind(console),
    debug: console.debug.bind(console),
  };

  onModuleInit() {
    this.ensurePatched();
  }

  listarRecentes(limit: number = 200): LogEntry[] {
    const safeLimit = Math.min(Math.max(Number(limit) || 200, 1), 1000);
    return DevConsoleBufferService.entries.slice(-safeLimit);
  }

  private ensurePatched() {
    if (DevConsoleBufferService.patched) {
      return;
    }

    const patch = (method: ConsoleMethod) => {
      const original = DevConsoleBufferService.originalConsole[method];

      console[method] = (...args: unknown[]) => {
        DevConsoleBufferService.pushEntry(method, args);
        original(...args);
      };
    };

    patch('log');
    patch('info');
    patch('warn');
    patch('error');
    patch('debug');

    DevConsoleBufferService.patched = true;
  }

  private static pushEntry(method: ConsoleMethod, args: unknown[]) {
    const message = DevConsoleBufferService.formatArgs(args);
    const level = DevConsoleBufferService.mapLevel(method);

    DevConsoleBufferService.entries.push({
      timestamp: new Date().toISOString(),
      level,
      message,
      raw: message,
      origin: 'stdout',
      source: 'stdout',
    });

    if (DevConsoleBufferService.entries.length > DevConsoleBufferService.MAX_ENTRIES) {
      DevConsoleBufferService.entries.splice(
        0,
        DevConsoleBufferService.entries.length - DevConsoleBufferService.MAX_ENTRIES,
      );
    }
  }

  private static formatArgs(args: unknown[]): string {
    if (args.length === 0) {
      return '';
    }

    try {
      if (
        typeof args[0] === 'string' &&
        DevConsoleBufferService.hasUtilFormatPlaceholder(args[0])
      ) {
        return util.format(args[0], ...args.slice(1));
      }

      return args.map((arg) => DevConsoleBufferService.formatArg(arg)).join(' ');
    } catch {
      return args
        .map((arg) => {
          try {
            return String(arg);
          } catch {
            return '[unserializable]';
          }
        })
        .join(' ');
    }
  }

  private static hasUtilFormatPlaceholder(message: string): boolean {
    return /%[sdifoOj%]/.test(message);
  }

  private static formatArg(arg: unknown): string {
    if (typeof arg === 'string') {
      return arg;
    }

    if (arg instanceof Error) {
      return arg.stack || arg.message;
    }

    return util.inspect(arg, {
      depth: 8,
      colors: false,
      breakLength: 100,
      compact: false,
      maxArrayLength: 200,
      maxStringLength: 10000,
    });
  }

  private static mapLevel(method: ConsoleMethod): string {
    switch (method) {
      case 'error':
        return 'error';
      case 'warn':
        return 'warn';
      case 'debug':
        return 'debug';
      case 'info':
        return 'info';
      default:
        return 'info';
    }
  }
}
