/**
 * Gerenciador de Estado da Janela Electron
 * Persiste tamanho e posição da janela entre execuções
 *
 * Implementado conforme recomendação de UX/Performance (Fase 2)
 */

import * as path from 'path';
import * as fs from 'fs';
import { app } from 'electron';
import { logger } from './logger';

export interface WindowState {
  x?: number;
  y?: number;
  width: number;
  height: number;
  maximized: boolean;
  fullscreen: boolean;
}

export class WindowStateManager {
  private stateFile: string;
  private readonly defaultState: WindowState = {
    width: 1400,
    height: 900,
    maximized: false,
    fullscreen: false,
  };

  constructor() {
    const userDataPath = app.getPath('userData');
    this.stateFile = path.join(userDataPath, 'window-state.json');
  }

  /**
   * Carrega o estado da janela do arquivo
   */
  loadState(): WindowState {
    try {
      if (fs.existsSync(this.stateFile)) {
        const data = fs.readFileSync(this.stateFile, 'utf-8');
        const state = JSON.parse(data) as WindowState;

        // Validar valores carregados
        if (this.isValidState(state)) {
          logger.info('[WindowState] Estado da janela carregado com sucesso');
          return state;
        } else {
          logger.warn('[WindowState] Estado da janela inválido, usando padrão');
          return { ...this.defaultState };
        }
      }
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      logger.error(`[WindowState] Erro ao carregar estado: ${msg}`);
    }

    return { ...this.defaultState };
  }

  /**
   * Salva o estado atual da janela
   */
  saveState(state: WindowState): void {
    try {
      const userDataPath = app.getPath('userData');

      // Criar diretório se não existir
      if (!fs.existsSync(userDataPath)) {
        fs.mkdirSync(userDataPath, { recursive: true });
      }

      fs.writeFileSync(this.stateFile, JSON.stringify(state, null, 2));
      logger.info('[WindowState] Estado da janela salvo com sucesso');
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      logger.error(`[WindowState] Erro ao salvar estado: ${msg}`);
    }
  }

  /**
   * Valida se o estado da janela é válido
   */
  private isValidState(state: unknown): state is WindowState {
    if (!state || typeof state !== 'object') {
      return false;
    }

    const s = state as Record<string, unknown>;

    // Verificar campos obrigatórios
    if (typeof s.width !== 'number' || typeof s.height !== 'number') {
      return false;
    }

    // Verificar valores mínimos
    if (s.width < 640 || s.height < 480) {
      return false;
    }

    // Verificar valores máximos (não pode ser maior que 2 vezes o padrão)
    if (s.width > 2800 || s.height > 1800) {
      return false;
    }

    // Coordenadas opcionais - validar se existem
    if (typeof s.x !== 'undefined' && (typeof s.x !== 'number' || s.x < 0 || s.x > 7680)) {
      return false;
    }

    if (typeof s.y !== 'undefined' && (typeof s.y !== 'number' || s.y < 0 || s.y > 4320)) {
      return false;
    }

    // Booleanos
    if (typeof s.maximized !== 'boolean' || typeof s.fullscreen !== 'boolean') {
      return false;
    }

    return true;
  }

  /**
   * Retorna o estado padrão
   */
  getDefaultState(): WindowState {
    return { ...this.defaultState };
  }
}

// Instância singleton
let instance: WindowStateManager | null = null;

export function getWindowStateManager(): WindowStateManager {
  if (!instance) {
    instance = new WindowStateManager();
  }
  return instance;
}
