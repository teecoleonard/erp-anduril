import api from './api';

export type DevLogSource = 'all' | 'stdout' | 'combined' | 'error';

export interface DevLogEntry {
  timestamp: string | null;
  level: string;
  message: string;
  context?: string;
  trace?: string;
  stack?: string;
  raw: string;
  source?: string;
  origin?: 'file' | 'stdout';
}

export interface DevLogsResponse {
  logs: DevLogEntry[];
  source: DevLogSource;
  limit: number;
  total: number;
  logsDir: string;
}

export const devToolsService = {
  listarLogs: async (
    limit: number = 200,
    source: DevLogSource = 'all',
  ): Promise<DevLogsResponse> => {
    const response = await api.get<DevLogsResponse>('/dev/logs', {
      params: { limit, source },
    });

    return response.data;
  },
};
