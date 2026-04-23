import { Injectable, Inject, ForbiddenException } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import * as fs from 'fs';
import { promises as fsPromises } from 'fs';
import * as path from 'path';
import * as os from 'os';
import { DatabaseService } from '../database/database.service';
import { LoggerService } from '../common/logger/logger.service';
import { BackupAccessService } from './backup-access.service';

/**
 * Serviço de Backup com proteção contra acesso não autorizado
 * 
 * SEGURANÇA:
 * - O método realizarBackup() é público mas protegido
 * - Verificação de ambiente para controlar quem pode chamar
 * - Apenas CnabService e RetornoService devem usar via backupAntesOperacaoCritica()
 * - Controllers não devem acessar realizarBackup() diretamente
 * 
 * VARIÁVEL DE AMBIENTE:
 * - BACKUP_ALLOW_DIRECT_ACCESS=true: permite acesso direto (apenas desenvolvimento)
 * - Padrão: false (apenas operações internas via backupAntesOperacaoCritica)
 */
@Injectable()
export class BackupService {
  private readonly backupsDir: string;
  private readonly allowDirectAccess: boolean;

  constructor(
    @Inject(DatabaseService)
    private readonly databaseService: DatabaseService,
    @Inject(LoggerService)
    private readonly logger: LoggerService,
    @Inject(BackupAccessService)
    private readonly backupAccess: BackupAccessService,
  ) {
    // Define diretório de backups
    this.backupsDir = process.env.NODE_ENV === 'production'
      ? path.join(os.homedir(), 'AppData', 'Roaming', 'erp-anduril', 'backups')
      : path.join(process.cwd(), 'backups');

    // Flag de segurança: permite acesso direto apenas se explicitamente configurado
    // Padrão: false (seguro) - apenas backupAntesOperacaoCritica() é seguro para usar
    this.allowDirectAccess = process.env.BACKUP_ALLOW_DIRECT_ACCESS === 'true';

    // Garante que o diretório de backups existe (assíncrono, não bloqueia)
    this.initializeBackupDir();
  }

  /**
   * Inicializa o diretório de backups de forma assíncrona
   */
  private async initializeBackupDir(): Promise<void> {
    try {
      await fsPromises.mkdir(this.backupsDir, { recursive: true });
      this.logger.log(`Diretório de backups pronto: ${this.backupsDir}`, 'BackupService');
      
      // Realizar backup inicial assim que o servidor iniciar
      this.logger.log('Executando backup inicial na inicialização do servidor', 'BackupService');
      try {
        await this.realizarBackup();
        await this.limparBackupsAntigos(20); // Manter os 20 mais recentes
        this.backupAccess.audit('startup', 'success');
        this.logger.log('Backup inicial concluído com sucesso', 'BackupService');
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        const errorStack = error instanceof Error ? error.stack : undefined;
        this.backupAccess.audit('startup', 'failed');
        this.logger.error(
          `Erro ao executar backup inicial: ${errorMessage}`,
          errorStack,
          'BackupService',
        );
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      this.logger.error(
        `Erro ao criar diretório de backups: ${errorMessage}`,
        undefined,
        'BackupService',
      );
    }
  }

  /**
   * Executa backup automaticamente a cada 2 horas
   */
  @Cron('0 */2 * * *', {
    name: 'backup-automatico-2h',
    timeZone: 'America/Sao_Paulo',
  })
  async backupAutomatico(): Promise<void> {
    this.logger.log('Iniciando backup automático (a cada 2 horas)', 'BackupService');
    try {
      await this.realizarBackup();
      await this.limparBackupsAntigos(20); // Manter os 20 mais recentes
      this.backupAccess.audit('scheduled', 'success');
      this.logger.log('Backup automático concluído com sucesso', 'BackupService');
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      const errorStack = error instanceof Error ? error.stack : undefined;
      this.backupAccess.audit('scheduled', 'failed');
      this.logger.error(
        `Erro ao executar backup automático: ${errorMessage}`,
        errorStack,
        'BackupService',
      );
    }
  }

  /**
   * Executa backup manual antes de operações críticas
   * Exemplo: antes de gerar CNAB, importar retorno, etc.
   * 
   * USO RECOMENDADO: Este é o método seguro para chamar dentro da aplicação
   * Encapsula logging e tratamento de erros + auditoria
   */
  async backupAntesOperacaoCritica(): Promise<string> {
    this.logger.log('Iniciando backup antes de operação crítica', 'BackupService');
    try {
      const backupPath = await this.realizarBackup();
      this.backupAccess.audit('critical', 'success');
      this.logger.log(`Backup crítico criado: ${backupPath}`, 'BackupService');
      return backupPath;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      const errorStack = error instanceof Error ? error.stack : undefined;
      this.backupAccess.audit('critical', 'failed');
      
      // Se o erro é porque o arquivo não existe, loga mais informações
      if (errorMessage.includes('não encontrado') || errorMessage.includes('ENOENT')) {
        const dbPath = this.databaseService.getDbPath();
        this.logger.error(
          `Erro ao executar backup crítico: ${errorMessage}. Caminho esperado: ${dbPath}. Verifique se o banco foi inicializado corretamente.`,
          errorStack,
          'BackupService',
        );
      } else {
        this.logger.error(
          `Erro ao executar backup crítico: ${errorMessage}`,
          errorStack,
          'BackupService',
        );
      }
      
      throw error;
    }
  }

  /**
   * Realiza backup manual por requisição do admin
   * 
   * Este método é protegido pela senha BACKUP_ADMIN_PASSWORD
   * Auditoria é registrada com IP do cliente
   * 
   * @param ipAddress IP do cliente (para auditoria)
   * @returns Informações do backup criado
   */
  async realizarBackupManual(ipAddress?: string): Promise<{ 
    nome: string; 
    caminho: string; 
    tamanho: number; 
    timestamp: string;
  }> {
    this.logger.log(
      `Iniciando backup manual solicitado por ${ipAddress || 'admin'}`,
      'BackupService',
    );

    try {
      const backupPath = await this.realizarBackup();
      const stats = fs.statSync(backupPath);
      const nomeArquivo = path.basename(backupPath);

      this.backupAccess.audit('manual', 'success', ipAddress, 'Backup manual realizado com sucesso');

      this.logger.log(
        `✓ Backup manual criado com sucesso: ${nomeArquivo}`,
        'BackupService',
      );

      return {
        nome: nomeArquivo,
        caminho: backupPath,
        tamanho: stats.size,
        timestamp: new Date().toISOString(),
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      const errorStack = error instanceof Error ? error.stack : undefined;

      this.backupAccess.audit('manual', 'failed', ipAddress, `Erro: ${errorMessage}`);

      this.logger.error(
        `❌ Erro ao criar backup manual: ${errorMessage}`,
        errorStack,
        'BackupService',
      );

      throw error;
    }
  }

  /**
   * Formata data para padrão brasileiro (DD-MM-YYYY_HHmmss)
   * @param date Data a formatar
   * @returns String formatada
   */
  private formatarDataBrasileira(date: Date): string {
    const dia = String(date.getDate()).padStart(2, '0');
    const mes = String(date.getMonth() + 1).padStart(2, '0');
    const ano = date.getFullYear();
    const hora = String(date.getHours()).padStart(2, '0');
    const minuto = String(date.getMinutes()).padStart(2, '0');
    const segundo = String(date.getSeconds()).padStart(2, '0');
    return `${dia}-${mes}-${ano}_${hora}${minuto}${segundo}`;
  }

  /**
   * Realiza o backup do banco de dados
   * 
   * ⚠️ AVISO: Método público com proteção de acesso
   * 
   * RESTRIÇÕES:
   * - Chamadas via backupAntesOperacaoCritica() são PERMITIDAS (operações críticas)
   * - Chamadas via backupDiario() são PERMITIDAS (backup agendado)
   * - Chamadas diretas de Controllers são BLOQUEADAS (use backupAntesOperacaoCritica())
   * - Modo debug: BACKUP_ALLOW_DIRECT_ACCESS=true remove todas as verificações
   * 
   * @throws ForbiddenException se acesso direto não for permitido
   * @returns Caminho do arquivo de backup criado
   */
  async realizarBackup(): Promise<string> {
    // Verificar se acesso direto é permitido (segurança)
    if (!this.allowDirectAccess) {
      // Stack trace inspection: permitir apenas métodos conhecidos
      const stack = new Error().stack || '';
      
      // Métodos que podem chamar realizarBackup() diretamente
      const methodsAllowed = [
        'backupAntesOperacaoCritica',  // Chamadas de operações críticas
        'backupAutomatico',             // Backup agendado a cada 2 horas
        'realizarBackupManual',         // Backup manual de admin
        'initializeBackupDir',          // Backup inicial na inicialização
      ];
      
      // Verificar se a chamada veio de um desses métodos
      const isCalledFromAllowedMethod = methodsAllowed.some(method => 
        stack.includes(method)
      );
      
      // Se NÃO veio de um método permitido E SIM de um Controller, bloquear
      if (!isCalledFromAllowedMethod && stack.includes('Controller')) {
        this.logger.error(
          '❌ ACESSO BLOQUEADO: Controller tentou chamar realizarBackup() diretamente. Use backupAntesOperacaoCritica() em vez disso.',
          undefined,
          'BackupService'
        );
        this.backupAccess.audit('critical', 'denied', undefined, 'Chamada direta de Controller');
        
        throw new ForbiddenException(
          'Acesso direto a backups não permitido de um endpoint HTTP. Use backupAntesOperacaoCritica() em vez disso.'
        );
      }
      
      // Se NÃO veio de um método permitido E NÃO é chamada interna conhecida, avisar (mas permitir)
      if (!isCalledFromAllowedMethod) {
        this.logger.warn(
          '⚠️ AVISO: realizarBackup() chamado de um contexto não documentado. Considere usar backupAntesOperacaoCritica().',
          'BackupService'
        );
      }
    }

    const dbPath = this.databaseService.getDbPath();
    
    // No Electron, o process.cwd() pode mudar entre a inicialização e o backup
    // Sempre resolve para caminho absoluto para garantir consistência
    let dbPathToUse: string;
    
    if (path.isAbsolute(dbPath)) {
      dbPathToUse = dbPath;
    } else {
      const backendDir = path.join(__dirname, '..', '..');
      const resolvedFromBackend = path.resolve(backendDir, dbPath);
      const resolvedFromCwd = path.resolve(process.cwd(), dbPath);
      
      if (fs.existsSync(resolvedFromBackend)) {
        dbPathToUse = resolvedFromBackend;
      } else if (fs.existsSync(resolvedFromCwd)) {
        dbPathToUse = resolvedFromCwd;
      } else {
        dbPathToUse = resolvedFromCwd;
      }
    }
    
    // Verifica se o arquivo existe
    let fileExists = false;
    let fileStats: fs.Stats | null = null;
    
    try {
      fileStats = fs.statSync(dbPathToUse);
      fileExists = fileStats.isFile();
    } catch (statError) {
      fileExists = fs.existsSync(dbPathToUse);
      
      if (!fileExists) {
        try {
          fs.accessSync(dbPathToUse, fs.constants.F_OK);
          fileExists = true;
        } catch {
          // Ignora erro de acesso
        }
        
        if (!fileExists) {
          throw new Error(`Arquivo do banco de dados não encontrado: ${dbPathToUse}. Verifique se o banco foi inicializado corretamente.`);
        }
      }
    }

    // Se já temos stats do arquivo, usa eles. Senão, tenta obter novamente
    let dbStats = fileStats;
    if (!dbStats) {
      try {
        dbStats = await fsPromises.stat(dbPathToUse);
        
        // Verifica se é um arquivo (não um diretório)
        if (!dbStats.isFile()) {
          throw new Error(`O caminho ${dbPathToUse} existe mas não é um arquivo`);
        }
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        this.logger.error(
          `Erro ao acessar arquivo do banco de dados: ${dbPathToUse}. Erro: ${errorMessage}`,
          undefined,
          'BackupService',
        );
        throw new Error(`Erro ao acessar arquivo do banco de dados: ${dbPathToUse}. Erro: ${errorMessage}`);
      }
    }

    // Garante que o diretório de backups existe antes de copiar
    // Usa recursive: true para criar todos os diretórios necessários na hierarquia
    try {
      // Sempre tenta criar o diretório (recursive: true não falha se já existir)
      await fsPromises.mkdir(this.backupsDir, { recursive: true });
      
      // Verifica se o diretório foi criado com sucesso
      const stats = await fsPromises.stat(this.backupsDir);
      if (!stats.isDirectory()) {
        throw new Error(`O caminho ${this.backupsDir} existe mas não é um diretório`);
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      this.logger.error(
        `Erro ao criar/verificar diretório de backups: ${errorMessage}`,
        undefined,
        'BackupService',
      );
      throw new Error(`Erro ao criar diretório de backups: ${errorMessage}`);
    }

    // Gera nome do arquivo de backup com timestamp em formato brasileiro
    const dataFormatada = this.formatarDataBrasileira(new Date());
    const backupFileName = `database-backup-${dataFormatada}.sqlite`;
    const backupPath = path.join(this.backupsDir, backupFileName);

    // Copia o arquivo do banco para o diretório de backups
    // No Windows, o SQLite pode manter o arquivo aberto, então tentamos múltiplas abordagens
    try {
      await fsPromises.copyFile(dbPathToUse, backupPath);
    } catch (copyError) {
      try {
        fs.copyFileSync(dbPathToUse, backupPath);
      } catch (syncError) {
        // Fallback final: ler o arquivo e escrever manualmente
        const backupDir = path.dirname(backupPath);
        if (!fs.existsSync(backupDir)) {
          fs.mkdirSync(backupDir, { recursive: true });
        }
        
        const fileContent = fs.readFileSync(dbPathToUse);
        fs.writeFileSync(backupPath, fileContent);
      }
    }

    // Obtém informações do arquivo para log
    const stats = await fsPromises.stat(backupPath);
    const fileSizeMB = (stats.size / (1024 * 1024)).toFixed(2);

    this.logger.log(
      `Backup criado: ${backupFileName} (${fileSizeMB} MB)`,
      'BackupService',
    );

    return backupPath;
  }

  /**
   * Limpa backups antigos, mantendo apenas os mais recentes
   * @param quantidadeManter Número de backups a manter (padrão: 7)
   */
  async limparBackupsAntigos(quantidadeManter: number = 7): Promise<void> {
    try {
      // Lista todos os arquivos de backup no diretório (assíncrono)
      const arquivosNomes = await fsPromises.readdir(this.backupsDir);
      
      // Filtra e mapeia para obter metadados
      const arquivosPromises = arquivosNomes
        .filter((arquivo) => arquivo.startsWith('database-backup-') && arquivo.endsWith('.sqlite'))
        .map(async (arquivo) => {
          const arquivoPath = path.join(this.backupsDir, arquivo);
          const stats = await fsPromises.stat(arquivoPath);
          return {
            nome: arquivo,
            caminho: arquivoPath,
            dataModificacao: stats.mtime,
          };
        });

      const arquivos = await Promise.all(arquivosPromises);

      // Ordena por data de modificação (mais recentes primeiro)
      arquivos.sort((a, b) => b.dataModificacao.getTime() - a.dataModificacao.getTime());

      // Se há mais backups do que o permitido, remove os mais antigos
      if (arquivos.length > quantidadeManter) {
        const backupsParaRemover = arquivos.slice(quantidadeManter);
        let removidos = 0;

        for (const backup of backupsParaRemover) {
          try {
            await fsPromises.unlink(backup.caminho);
            removidos++;
            this.logger.log(`Backup antigo removido: ${backup.nome}`, 'BackupService');
          } catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            this.logger.warn(
              `Erro ao remover backup ${backup.nome}: ${errorMessage}`,
              'BackupService',
            );
          }
        }

        this.logger.log(
          `${removidos} backup(s) antigo(s) removido(s). Mantidos ${quantidadeManter} backup(s) mais recente(s)`,
          'BackupService',
        );
      } else {
        this.logger.log(
          `${arquivos.length} backup(s) encontrado(s). Nenhum backup removido.`,
          'BackupService',
        );
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      const errorStack = error instanceof Error ? error.stack : undefined;
      this.logger.error(
        `Erro ao limpar backups antigos: ${errorMessage}`,
        errorStack,
        'BackupService',
      );
      throw error;
    }
  }

  /**
   * Lista todos os backups disponíveis com data formatada em português brasileiro
   * @returns Array com informações dos backups
   */
  async listarBackups(): Promise<Array<{ 
    nome: string; 
    caminho: string; 
    dataCriacao: Date; 
    dataFormatada: string;
    tamanho: number 
  }>> {
    try {
      const arquivosNomes = await fsPromises.readdir(this.backupsDir);
      
      // Filtra e mapeia para obter metadados
      const arquivosPromises = arquivosNomes
        .filter((arquivo) => arquivo.startsWith('database-backup-') && arquivo.endsWith('.sqlite'))
        .map(async (arquivo) => {
          const arquivoPath = path.join(this.backupsDir, arquivo);
          const stats = await fsPromises.stat(arquivoPath);
          return {
            nome: arquivo,
            caminho: arquivoPath,
            dataCriacao: stats.mtime,
            dataFormatada: this.formatarDataBrasileira(stats.mtime),
            tamanho: stats.size,
          };
        });

      const arquivos = await Promise.all(arquivosPromises);

      // Ordena por data de modificação (mais recentes primeiro)
      arquivos.sort((a, b) => b.dataCriacao.getTime() - a.dataCriacao.getTime());

      return arquivos;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      const errorStack = error instanceof Error ? error.stack : undefined;
      this.logger.error(
        `Erro ao listar backups: ${errorMessage}`,
        errorStack,
        'BackupService',
      );
      return [];
    }
  }

  /**
   * Restaura um backup específico
   * @param nomeBackup Nome do arquivo de backup a restaurar
   * @returns Informações da restauração
   * @throws Error se o backup não for encontrado
   */
  async restaurarBackup(nomeBackup: string): Promise<{ 
    sucesso: boolean; 
    mensagem: string; 
    backupRestaurado: string;
  }> {
    this.logger.log(`Iniciando restauração de backup: ${nomeBackup}`, 'BackupService');

    try {
      // Validar que o nome do arquivo é seguro (não contém path traversal)
      if (nomeBackup.includes('..') || nomeBackup.includes('/') || nomeBackup.includes('\\')) {
        throw new Error('Nome de backup inválido');
      }

      const backupPath = path.join(this.backupsDir, nomeBackup);

      // Verificar se o arquivo de backup existe (assíncrono)
      try {
        await fsPromises.stat(backupPath);
      } catch {
        throw new Error(`Backup não encontrado: ${nomeBackup}`);
      }

      // Obter caminho do banco de dados ativo
      const dbPath = this.databaseService.getDbPath();

      // Criar um backup do estado atual antes de restaurar (segurança)
      const estadoAtualBackup = `${dbPath}.pre-restore-${Date.now()}.backup`;
      try {
        await fsPromises.stat(dbPath);
        await fsPromises.copyFile(dbPath, estadoAtualBackup);
        this.logger.log(`Backup do estado atual criado: ${estadoAtualBackup}`, 'BackupService');
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        this.logger.warn(
          `Erro ao criar backup pré-restauração: ${errorMessage}`,
          'BackupService',
        );
      }

      // ✨ NOVO: Fechar conexão com banco de dados antes de copiar (libera lock do arquivo no Windows)
      this.databaseService.close();

      // Restaurar o backup (copiar arquivo de backup para o lugar do banco)
      await fsPromises.copyFile(backupPath, dbPath);

      // ✨ NOVO: Reinicializar o banco para rodar as migrações e restabelecer a conexão
      this.databaseService.reinicializarAposRestauracao();

      const stats = await fsPromises.stat(backupPath);
      const fileSizeMB = (stats.size / (1024 * 1024)).toFixed(2);

      this.backupAccess.audit('restore', 'success', undefined, `Restaurado: ${nomeBackup}`);

      this.logger.log(
        `✓ Backup restaurado com sucesso: ${nomeBackup} (${fileSizeMB} MB)`,
        'BackupService',
      );

      return {
        sucesso: true,
        mensagem: `Backup "${nomeBackup}" restaurado com sucesso`,
        backupRestaurado: nomeBackup,
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      const errorStack = error instanceof Error ? error.stack : undefined;

      this.backupAccess.audit('restore', 'failed', undefined, `Erro: ${errorMessage}`);

      this.logger.error(
        `❌ Erro ao restaurar backup: ${errorMessage}`,
        errorStack,
        'BackupService',
      );

      throw error;
    }
  }

  /**
   * Obtém o diretório de backups
   */
  getBackupsDir(): string {
    return this.backupsDir;
  }
}

