import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import Database from 'better-sqlite3';
import { DatabaseService } from './database.service';

describe('DatabaseService - Restauração e Reinicialização', () => {
  let service: DatabaseService;
  let workDir: string;
  let activeDbPath: string;
  let backupDbPath: string;

  const mockLogger = {
    log: jest.fn(),
    error: jest.fn(),
    warn: jest.fn(),
    debug: jest.fn(),
  };

  beforeAll(() => {
    // Usar um diretório temporário para os testes
    workDir = path.join(os.tmpdir(), `erp-test-restore-${Date.now()}`);
    fs.mkdirSync(workDir, { recursive: true });
    
    activeDbPath = path.join(workDir, 'database.sqlite');
    backupDbPath = path.join(workDir, 'backup-antigo.sqlite');
    
    // Sobrescrever process.cwd() ou variáveis de ambiente se necessário
    // mas vamos configurar a instância diretamente
  });

  afterAll(() => {
    // Limpar diretório de testes
    try {
      if (fs.existsSync(workDir)) {
        fs.rmSync(workDir, { recursive: true, force: true });
      }
    } catch (error) {
      console.error('Erro ao limpar diretório de testes', error);
    }
  });

  it('deve fechar a conexão, permitir sobrescrever o arquivo e reinicializar aplicando migrações', () => {
    // 1. Criar um "backup" antigo com uma estrutura parcial (sem a coluna conteudo_gerado)
    const backupDb = new Database(backupDbPath);
    backupDb.exec(`
      CREATE TABLE schema_migrations (
        id TEXT PRIMARY KEY,
        descricao TEXT NOT NULL,
        executada_em DATETIME DEFAULT CURRENT_TIMESTAMP
      );
      CREATE TABLE remessas_cnab (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        numero_remessa TEXT UNIQUE NOT NULL,
        data_geracao DATE NOT NULL,
        quantidade_boletos INTEGER NOT NULL,
        valor_total REAL NOT NULL
      );
      CREATE TABLE retornos_cnab (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        numero_retorno TEXT UNIQUE NOT NULL,
        data_processamento DATE NOT NULL,
        quantidade_registros INTEGER NOT NULL,
        remessa_id INTEGER
      );
    `);
    
    // Verifica se a migração antiga existe - propositamente não inserimos o log de migração
    // Isso simula um banco bem antigo onde a migração ainda não rodou.
    backupDb.close();

    // 2. Inicializar o serviço de banco de dados no "caminho atual"
    // Isso vai criar um banco novo, rodar migrações, etc.
    service = new DatabaseService(mockLogger as any);
    (service as any).dbPath = activeDbPath;
    service.initialize();
    
    // Garantir que a coluna TÁ lá no banco novo
    const columnsAfterInit = service.getDb().prepare('PRAGMA table_info(remessas_cnab)').all() as Array<{name: string}>;
    expect(columnsAfterInit.some(c => c.name === 'conteudo_gerado')).toBe(true);

    // 3. Simular restauração: fechar o banco
    service.close();

    // Sobrescrever o arquivo do banco ativo com o backup antigo usando fs (sem a coluna)
    fs.copyFileSync(backupDbPath, activeDbPath);

    // 4. Reinicializar
    service.reinicializarAposRestauracao();

    // 5. Verificar que a migração rodou novamente e agora a coluna existe
    const columnsAfterRestore = service.getDb().prepare('PRAGMA table_info(remessas_cnab)').all() as Array<{name: string}>;
	    const hasConteudoGerado = columnsAfterRestore.some(c => c.name === 'conteudo_gerado');
	    
	    expect(hasConteudoGerado).toBe(true);

	    // 6. Verificar que numero_retorno nao e mais unico globalmente
	    expect(() => {
	      service.getDb().prepare(
	        `INSERT INTO retornos_cnab (
	          numero_retorno, data_processamento, quantidade_registros, remessa_id
	        ) VALUES (?, ?, ?, ?)`,
	      ).run('00000001', '2026-04-22', 10, null);

	      service.getDb().prepare(
	        `INSERT INTO retornos_cnab (
	          numero_retorno, data_processamento, quantidade_registros, remessa_id
	        ) VALUES (?, ?, ?, ?)`,
	      ).run('00000001', '2026-04-23', 11, null);
	    }).not.toThrow();

	    // Fechar ao final do teste
	    service.close();
	  });
});
