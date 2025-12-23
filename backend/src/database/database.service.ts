import { Injectable, OnModuleInit } from '@nestjs/common';
import Database from 'better-sqlite3';
import * as path from 'path';
import * as os from 'os';
import * as fs from 'fs';

@Injectable()
export class DatabaseService implements OnModuleInit {
  private db!: Database.Database;
  private dbPath!: string;

  onModuleInit() {
    // Define localização do banco (AppData no Windows)
    this.dbPath = process.env.NODE_ENV === 'production'
      ? path.join(os.homedir(), 'AppData', 'Roaming', 'erp-anduril', 'database.sqlite')
      : path.join(process.cwd(), 'database.sqlite');

    // Garante que diretório existe
    const dbDir = path.dirname(this.dbPath);
    if (!fs.existsSync(dbDir)) {
      fs.mkdirSync(dbDir, { recursive: true });
    }

    this.db = new Database(this.dbPath);
    this.initTables();
    console.log(`📦 Banco de dados inicializado em: ${this.dbPath}`);
  }

  private initTables() {
    // ============================================
    // TABELA: CLIENTES
    // ============================================
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS clientes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nome TEXT NOT NULL,
        cpf TEXT UNIQUE NOT NULL,
        email TEXT,
        telefone TEXT,
        endereco TEXT,
        cidade TEXT,
        estado TEXT,
        cep TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // ============================================
    // TABELA: TERRENOS
    // ============================================
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS terrenos (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        codigo TEXT UNIQUE NOT NULL,
        descricao TEXT,
        metros REAL NOT NULL,
        valor_bruto REAL NOT NULL,
        valor_nominal REAL NOT NULL,
        valor_entrada REAL,
        quantidade_parcelas INTEGER,
        correcao REAL DEFAULT 0,
        condicoes_pagamento TEXT,
        status TEXT DEFAULT 'disponivel' CHECK(status IN ('disponivel', 'reservado', 'vendido')),
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // ============================================
    // TABELA: CONTRATOS
    // ============================================
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS contratos (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        cliente_id INTEGER NOT NULL,
        terreno_id INTEGER NOT NULL,
        numero_contrato TEXT UNIQUE NOT NULL,
        data_assinatura DATE NOT NULL,
        valor_total REAL NOT NULL,
        valor_entrada REAL,
        quantidade_parcelas INTEGER NOT NULL,
        valor_parcela REAL NOT NULL,
        correcao REAL DEFAULT 0,
        condicoes_pagamento TEXT,
        status TEXT DEFAULT 'ativo' CHECK(status IN ('ativo', 'cancelado', 'finalizado')),
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (cliente_id) REFERENCES clientes(id) ON DELETE RESTRICT,
        FOREIGN KEY (terreno_id) REFERENCES terrenos(id) ON DELETE RESTRICT
      );
    `);

    // ============================================
    // TABELA: BOLETOS
    // ============================================
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS boletos (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        contrato_id INTEGER NOT NULL,
        cliente_id INTEGER NOT NULL,
        numero_boleto TEXT UNIQUE NOT NULL,
        nosso_numero TEXT,
        parcela INTEGER NOT NULL,
        valor_parcela REAL NOT NULL,
        data_vencimento DATE NOT NULL,
        data_pagamento DATE,
        status TEXT DEFAULT 'aberto' CHECK(status IN ('aberto', 'liquidado', 'cancelado', 'vencido')),
        codigo_barras TEXT,
        linha_digitavel TEXT,
        observacoes TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (contrato_id) REFERENCES contratos(id) ON DELETE CASCADE,
        FOREIGN KEY (cliente_id) REFERENCES clientes(id) ON DELETE RESTRICT
      );
    `);

    // ============================================
    // TABELA: REMESSAS CNAB
    // ============================================
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS remessas_cnab (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        numero_remessa TEXT UNIQUE NOT NULL,
        data_remessa DATE NOT NULL,
        banco TEXT NOT NULL,
        quantidade_boletos INTEGER DEFAULT 0,
        arquivo_path TEXT,
        status TEXT DEFAULT 'gerada' CHECK(status IN ('gerada', 'enviada', 'processada')),
        observacoes TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // ============================================
    // TABELA: RETORNOS CNAB
    // ============================================
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS retornos_cnab (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        remessa_id INTEGER,
        numero_retorno TEXT UNIQUE NOT NULL,
        data_retorno DATE NOT NULL,
        banco TEXT NOT NULL,
        arquivo_path TEXT,
        boletos_processados INTEGER DEFAULT 0,
        boletos_liquidados INTEGER DEFAULT 0,
        boletos_rejeitados INTEGER DEFAULT 0,
        observacoes TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (remessa_id) REFERENCES remessas_cnab(id) ON DELETE SET NULL
      );
    `);

    // ============================================
    // TABELA: RELAÇÃO REMESSA-BOLETOS
    // ============================================
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS remessa_boletos (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        remessa_id INTEGER NOT NULL,
        boleto_id INTEGER NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (remessa_id) REFERENCES remessas_cnab(id) ON DELETE CASCADE,
        FOREIGN KEY (boleto_id) REFERENCES boletos(id) ON DELETE CASCADE,
        UNIQUE(remessa_id, boleto_id)
      );
    `);

    // ============================================
    // ÍNDICES PARA PERFORMANCE
    // ============================================
    this.db.exec(`
      -- Índices para clientes
      CREATE INDEX IF NOT EXISTS idx_clientes_cpf ON clientes(cpf);
      CREATE INDEX IF NOT EXISTS idx_clientes_nome ON clientes(nome);
      
      -- Índices para terrenos
      CREATE INDEX IF NOT EXISTS idx_terrenos_codigo ON terrenos(codigo);
      CREATE INDEX IF NOT EXISTS idx_terrenos_status ON terrenos(status);
      
      -- Índices para contratos
      CREATE INDEX IF NOT EXISTS idx_contratos_cliente ON contratos(cliente_id);
      CREATE INDEX IF NOT EXISTS idx_contratos_terreno ON contratos(terreno_id);
      CREATE INDEX IF NOT EXISTS idx_contratos_numero ON contratos(numero_contrato);
      CREATE INDEX IF NOT EXISTS idx_contratos_data ON contratos(data_assinatura);
      CREATE INDEX IF NOT EXISTS idx_contratos_status ON contratos(status);
      
      -- Índices para boletos
      CREATE INDEX IF NOT EXISTS idx_boletos_contrato ON boletos(contrato_id);
      CREATE INDEX IF NOT EXISTS idx_boletos_cliente ON boletos(cliente_id);
      CREATE INDEX IF NOT EXISTS idx_boletos_status ON boletos(status);
      CREATE INDEX IF NOT EXISTS idx_boletos_vencimento ON boletos(data_vencimento);
      CREATE INDEX IF NOT EXISTS idx_boletos_numero ON boletos(numero_boleto);
      
      -- Índices para CNAB
      CREATE INDEX IF NOT EXISTS idx_remessas_data ON remessas_cnab(data_remessa);
      CREATE INDEX IF NOT EXISTS idx_remessas_status ON remessas_cnab(status);
      CREATE INDEX IF NOT EXISTS idx_retornos_remessa ON retornos_cnab(remessa_id);
      CREATE INDEX IF NOT EXISTS idx_remessa_boletos_remessa ON remessa_boletos(remessa_id);
      CREATE INDEX IF NOT EXISTS idx_remessa_boletos_boleto ON remessa_boletos(boleto_id);
    `);

    console.log('✅ Tabelas do banco de dados criadas com sucesso');
  }

  getDb(): Database.Database {
    return this.db;
  }

  getDbPath(): string {
    return this.dbPath;
  }
}


