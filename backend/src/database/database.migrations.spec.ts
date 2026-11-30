import Database from 'better-sqlite3';
import { DatabaseService } from './database.service';

describe('DatabaseService - migracoes versionadas', () => {
  let db: Database.Database;
  let service: DatabaseService;

  const mockLogger = {
    log: jest.fn(),
    error: jest.fn(),
    warn: jest.fn(),
    debug: jest.fn(),
  };

  beforeEach(() => {
    db = new Database(':memory:');
    service = new DatabaseService(mockLogger as any);

    // Inject in-memory DB to test only versioned migrations
    (service as any).db = db;

    db.exec(`
      CREATE TABLE remessas_cnab (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        numero_remessa TEXT UNIQUE NOT NULL,
        data_geracao DATE NOT NULL,
        quantidade_boletos INTEGER NOT NULL,
        valor_total REAL NOT NULL,
        arquivo_gerado TEXT,
        observacoes TEXT
      );

      CREATE TABLE retornos_cnab (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        numero_retorno TEXT UNIQUE NOT NULL,
        data_processamento DATE NOT NULL,
        quantidade_registros INTEGER NOT NULL,
        arquivo_processado TEXT,
        observacoes TEXT
      );
    `);
  });

  afterEach(() => {
    db.close();
    jest.clearAllMocks();
  });

  it('deve adicionar colunas CNAB faltantes e registrar migracoes', () => {
    (service as any).executarMigracoesVersionadas();

    const colunasRemessas = db
      .prepare('PRAGMA table_info(remessas_cnab)')
      .all() as Array<{ name: string }>;
    const colunasRetornos = db
      .prepare('PRAGMA table_info(retornos_cnab)')
      .all() as Array<{ name: string }>;

    expect(colunasRemessas.some((c) => c.name === 'conteudo_gerado')).toBe(true);
    expect(colunasRetornos.some((c) => c.name === 'conteudo_original')).toBe(true);
    expect(colunasRetornos.some((c) => c.name === 'conteudo_normalizado')).toBe(true);
    expect(colunasRetornos.some((c) => c.name === 'quantidade_atualizados')).toBe(true);
    expect(colunasRetornos.some((c) => c.name === 'quantidade_nao_encontrados')).toBe(true);
    expect(colunasRetornos.some((c) => c.name === 'quantidade_erros')).toBe(true);

    const migracaoConteudo = db
      .prepare('SELECT id FROM schema_migrations WHERE id = ?')
      .get('2026_04_17_cnab_historico_conteudo') as { id: string } | undefined;
    expect(migracaoConteudo?.id).toBe('2026_04_17_cnab_historico_conteudo');

    const migracaoNumeroNaoUnico = db
      .prepare('SELECT id FROM schema_migrations WHERE id = ?')
      .get('2026_04_22_retornos_numero_nao_unico') as { id: string } | undefined;
    expect(migracaoNumeroNaoUnico?.id).toBe('2026_04_22_retornos_numero_nao_unico');
  });

  it('deve remover unicidade global de numero_retorno', () => {
    (service as any).executarMigracoesVersionadas();

    expect(() => {
      db.prepare(
        `INSERT INTO retornos_cnab (
          numero_retorno, data_processamento, quantidade_registros, arquivo_processado
        ) VALUES (?, ?, ?, ?)`,
      ).run('00000001', '2026-04-22', 10, 'retorno_1.txt');

      db.prepare(
        `INSERT INTO retornos_cnab (
          numero_retorno, data_processamento, quantidade_registros, arquivo_processado
        ) VALUES (?, ?, ?, ?)`,
      ).run('00000001', '2026-04-23', 12, 'retorno_2.txt');
    }).not.toThrow();
  });

  it('nao deve reaplicar migracoes ja executadas', () => {
    (service as any).executarMigracoesVersionadas();
    (service as any).executarMigracoesVersionadas();

    const totalConteudo = db
      .prepare('SELECT COUNT(*) as c FROM schema_migrations WHERE id = ?')
      .get('2026_04_17_cnab_historico_conteudo') as { c: number };
    expect(totalConteudo.c).toBe(1);

    const totalNumeroNaoUnico = db
      .prepare('SELECT COUNT(*) as c FROM schema_migrations WHERE id = ?')
      .get('2026_04_22_retornos_numero_nao_unico') as { c: number };
    expect(totalNumeroNaoUnico.c).toBe(1);
  });

  it('deve recalcular saldo_devedor de todos os contratos uma única vez', () => {
    (service as any).criarTabelaMigracoes();
    db.exec(`
      CREATE TABLE contratos (
        id INTEGER PRIMARY KEY, quantidade_parcelas INTEGER, valor_parcela REAL,
        primeira_parcela REAL, saldo_devedor REAL, updated_at TEXT
      );
      CREATE TABLE boletos (
        id INTEGER PRIMARY KEY AUTOINCREMENT, contrato_id INTEGER, parcela INTEGER,
        valor_parcela REAL, valor_pago REAL, status TEXT
      );
      -- 4 parcelas de 100 reajustadas para 110; saldo antigo gravado sem reajuste
      INSERT INTO contratos VALUES (1, 4, 110, 100, 300, NULL);
      INSERT INTO boletos (contrato_id, parcela, valor_parcela, valor_pago, status)
        VALUES (1, 1, 100, 105, 'baixado'), (1, 2, 100, NULL, 'vencido');
    `);

    (service as any).executarMigracaoRecalcularSaldoDevedor();
    // parcela 2 em aberto (100) + parcelas 3 e 4 sem boleto (2 x 110)
    expect((db.prepare('SELECT saldo_devedor s FROM contratos WHERE id = 1').get() as any).s).toBe(320);

    // Segunda execução não recalcula de novo
    db.prepare('UPDATE contratos SET saldo_devedor = 1 WHERE id = 1').run();
    (service as any).executarMigracaoRecalcularSaldoDevedor();
    expect((db.prepare('SELECT saldo_devedor s FROM contratos WHERE id = 1').get() as any).s).toBe(1);
    const registros = db
      .prepare("SELECT COUNT(*) c FROM schema_migrations WHERE id = '2026_11_30_recalcular_saldo_devedor_reajuste'")
      .get() as { c: number };
    expect(registros.c).toBe(1);
  });
});
