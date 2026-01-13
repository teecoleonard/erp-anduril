import { Injectable, OnModuleInit, Inject } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { LoggerService } from '../common/logger/logger.service';

interface ConfigData {
  exportacaoPasta?: string;
}

@Injectable()
export class ConfigService implements OnModuleInit {
  private configPath!: string;
  private config: ConfigData = {};

  constructor(
    @Inject(LoggerService)
    private readonly logger: LoggerService,
  ) {}

  onModuleInit() {
    // Define localização do arquivo de configuração
    const configDir = process.env.NODE_ENV === 'production'
      ? path.join(os.homedir(), 'AppData', 'Roaming', 'erp-anduril')
      : process.cwd();

    this.configPath = path.join(configDir, 'config.json');

    // Garante que diretório existe
    const configDirPath = path.dirname(this.configPath);
    if (!fs.existsSync(configDirPath)) {
      fs.mkdirSync(configDirPath, { recursive: true });
    }

    // Carrega configuração existente
    this.carregarConfig();
  }

  private carregarConfig(): void {
    try {
      if (fs.existsSync(this.configPath)) {
        const data = fs.readFileSync(this.configPath, 'utf8');
        this.config = JSON.parse(data);
        this.logger.log(`Configuração carregada de: ${this.configPath}`, 'ConfigService');
      } else {
        // Cria arquivo de configuração padrão
        this.salvarConfig();
      }
    } catch (error) {
      this.logger.error(
        `Erro ao carregar configuração: ${error instanceof Error ? error.message : String(error)}`,
        'ConfigService',
      );
      // Continua com configuração vazia
      this.config = {};
    }
  }

  private salvarConfig(): void {
    try {
      fs.writeFileSync(this.configPath, JSON.stringify(this.config, null, 2), 'utf8');
    } catch (error) {
      this.logger.error(
        `Erro ao salvar configuração: ${error instanceof Error ? error.message : String(error)}`,
        'ConfigService',
      );
      throw error;
    }
  }

  getExportacaoPasta(): string | null {
    return this.config.exportacaoPasta || null;
  }

  setExportacaoPasta(pasta: string): void {
    // Validar se a pasta existe e é um diretório
    if (!fs.existsSync(pasta)) {
      throw new Error(`Pasta não existe: ${pasta}`);
    }

    const stats = fs.statSync(pasta);
    if (!stats.isDirectory()) {
      throw new Error(`Caminho não é um diretório: ${pasta}`);
    }

    this.config.exportacaoPasta = pasta;
    this.salvarConfig();
    this.logger.log(`Pasta de exportação configurada: ${pasta}`, 'ConfigService');
  }
}
