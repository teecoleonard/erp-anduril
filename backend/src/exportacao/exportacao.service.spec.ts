import { Test, TestingModule } from '@nestjs/testing';
import { ExportacaoService } from './exportacao.service';
import { DatabaseService } from '../database/database.service';
import { BoletosService } from '../boletos/boletos.service';
import { ConfigService } from '../config/config.service';
import { LoggerService } from '../common/logger/logger.service';
import { ExportacaoGateway } from './exportacao.gateway';
import Database from 'better-sqlite3';

// ─── Helpers ─────────────────────────────────────────────────────────────────

function createInMemoryDb(): Database.Database {
  const db = new Database(':memory:');
  db.exec(`
    CREATE TABLE cadastro_contratual (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nome_completo TEXT NOT NULL,
      cpf_cnpj TEXT NOT NULL UNIQUE,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE terrenos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      matricula TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'disponivel',
      preco REAL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE contratos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      cliente_id INTEGER NOT NULL,
      terreno_id INTEGER NOT NULL,
      numero_contrato TEXT NOT NULL,
      data_assinatura TEXT NOT NULL,
      valor_total REAL NOT NULL,
      valor_entrada REAL DEFAULT 0,
      saldo_financiado REAL NOT NULL,
      valor_parcela REAL NOT NULL,
      corretor TEXT,
      taxa REAL,
      data_vencimento TEXT,
      primeira_parcela REAL,
      saldo_devedor REAL NOT NULL,
      quantidade_parcelas INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'ativo',
      indice_de_reajuste REAL,
      data_do_ultimo_reajuste TEXT,
      contrato_especial INTEGER DEFAULT 0,
      dia_do_vencimento INTEGER,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE boletos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      contrato_id INTEGER NOT NULL,
      cliente_id INTEGER NOT NULL,
      cadastro_simplificado_id INTEGER,
      numero_boleto TEXT NOT NULL,
      nosso_numero TEXT,
      parcela INTEGER NOT NULL,
      valor_parcela REAL NOT NULL,
      data_vencimento TEXT NOT NULL,
      data_pagamento TEXT,
      status TEXT NOT NULL DEFAULT 'aberto',
      codigo_barras TEXT,
      linha_digitavel TEXT,
      observacoes TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE remessas_cnab (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      numero_remessa TEXT NOT NULL,
      data_geracao TEXT NOT NULL,
      quantidade_boletos INTEGER,
      valor_total REAL,
      arquivo_gerado TEXT,
      status TEXT,
      observacoes TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE retornos_cnab (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      remessa_id INTEGER,
      numero_retorno TEXT,
      data_processamento TEXT,
      quantidade_registros INTEGER,
      quantidade_aceitos INTEGER,
      quantidade_rejeitados INTEGER,
      arquivo_processado TEXT,
      observacoes TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
  `);
  return db;
}

// ─── Suite ────────────────────────────────────────────────────────────────────

describe('ExportacaoService', () => {
  let service: ExportacaoService;
  let db: Database.Database;

  const mockBoletosService = {
    findAll: jest.fn().mockResolvedValue([]),
  };

  const mockConfigService = {
    getExportacaoPasta: jest.fn().mockReturnValue(null),
  };

  const mockLogger = {
    log: jest.fn(),
    error: jest.fn(),
  };

  const mockGateway = {
    emitSuccess: jest.fn(),
    emitError: jest.fn(),
  };

  beforeEach(async () => {
    db = createInMemoryDb();
    const mockDbService = { getDb: jest.fn().mockReturnValue(db) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ExportacaoService,
        { provide: DatabaseService, useValue: mockDbService },
        { provide: BoletosService, useValue: mockBoletosService },
        { provide: ConfigService, useValue: mockConfigService },
        { provide: LoggerService, useValue: mockLogger },
        { provide: ExportacaoGateway, useValue: mockGateway },
      ],
    }).compile();

    service = module.get<ExportacaoService>(ExportacaoService);
  });

  afterEach(() => {
    db.close();
    jest.clearAllMocks();
  });

  describe('exportarClientes', () => {
    it('deve gerar um Buffer contendo a planilha de clientes', async () => {
      db.prepare("INSERT INTO cadastro_contratual (nome_completo, cpf_cnpj) VALUES ('João', '123')").run();
      
      const buffer = await service.exportarClientes();
      
      expect(buffer).toBeInstanceOf(Buffer);
      expect(buffer.length).toBeGreaterThan(0);
    });
  });

  describe('exportarTerrenos', () => {
    it('deve gerar um Buffer contendo a planilha de terrenos', async () => {
      db.prepare("INSERT INTO terrenos (matricula, status, preco) VALUES ('MAT001', 'disponivel', 50000)").run();
      
      const buffer = await service.exportarTerrenos();
      
      expect(buffer).toBeInstanceOf(Buffer);
      expect(buffer.length).toBeGreaterThan(0);
    });
  });

  describe('exportarContratos', () => {
    it('deve retornar Buffer com dados via JOIN de cliente', async () => {
      const cId = db.prepare("INSERT INTO cadastro_contratual (nome_completo, cpf_cnpj) VALUES ('João', '123')").run().lastInsertRowid;
      db.prepare(`
        INSERT INTO contratos (
          cliente_id, terreno_id, numero_contrato, data_assinatura, 
          valor_total, saldo_financiado, valor_parcela, saldo_devedor, quantidade_parcelas
        ) VALUES (?, 1, 'CON001', '2024-01-01', 1000, 1000, 100, 1000, 10)
      `).run(cId);
      
      const buffer = await service.exportarContratos();
      expect(buffer).toBeInstanceOf(Buffer);
    });
  });

  describe('exportarRelatorioCompleto', () => {
    it('deve gerar planilha com múltiplas abas', async () => {
      const buffer = await service.exportarRelatorioCompleto();
      expect(buffer).toBeInstanceOf(Buffer);
    });
  });

  describe('precisaAtualizarDados', () => {
    it('deve retornar true se houver dados modificados após a última exportação', () => {
      // Inserir um contrato
      db.prepare(`
        INSERT INTO contratos (
          cliente_id, terreno_id, numero_contrato, data_assinatura, 
          valor_total, saldo_financiado, valor_parcela, saldo_devedor, quantidade_parcelas, updated_at
        ) VALUES (1, 1, 'C1', '2024-01-01', 100, 100, 10, 100, 10, '2024-04-09 10:00:00')
      `).run();
      
      // Simular última exportação há 1 hora atrás
      const umaHoraAtras = new Date('2024-04-09 09:00:00').getTime();
      (service as any).ultimaAtualizacao.set('relatorio_completo', umaHoraAtras);
      
      expect(service['precisaAtualizarDados']()).toBe(true);
    });

    it('deve retornar false se os dados forem mais antigos que a última exportação', () => {
      db.prepare(`
        INSERT INTO contratos (
          cliente_id, terreno_id, numero_contrato, data_assinatura, 
          valor_total, saldo_financiado, valor_parcela, saldo_devedor, quantidade_parcelas, updated_at
        ) VALUES (1, 1, 'C1', '2024-01-01', 100, 100, 10, 100, 10, '2024-04-09 08:00:00')
      `).run();
      
      const agora = new Date('2024-04-09 11:00:00').getTime();
      (service as any).ultimaAtualizacao.set('relatorio_completo', agora);
      
      expect(service['precisaAtualizarDados']()).toBe(false);
    });
  });
});
