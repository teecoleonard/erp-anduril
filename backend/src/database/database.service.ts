import { Injectable, OnModuleInit, Inject, BadRequestException } from '@nestjs/common';
import Database from 'better-sqlite3';
import * as path from 'path';
import * as os from 'os';
import * as fs from 'fs';
import { LoggerService } from '../common/logger/logger.service';
import { validarCPF, validarCNPJ } from '../common/validators/cpf-cnpj.validator';

@Injectable()
export class DatabaseService implements OnModuleInit {
  private db!: Database.Database;
  private dbPath!: string;

  constructor(
    @Inject(LoggerService)
    private readonly logger: LoggerService,
  ) {}

  onModuleInit() {
    // DB_PATH via env (Docker) → AppData (Windows prod) → cwd (dev)
    if (process.env.DB_PATH) {
      this.dbPath = process.env.DB_PATH;
    } else if (process.env.NODE_ENV === 'production') {
      this.dbPath = path.join(os.homedir(), 'AppData', 'Roaming', 'erp-anduril', 'database.sqlite');
    } else {
      this.dbPath = path.join(process.cwd(), 'database.sqlite');
    }

    // Garante que diretório existe
    const dbDir = path.dirname(this.dbPath);
    if (!fs.existsSync(dbDir)) {
      fs.mkdirSync(dbDir, { recursive: true });
    }

    try {
      this.db = new Database(this.dbPath);
      
      // Validação early: verificar dados da empresa do .env se presentes
      this.validarConfiguracaoEmpresa();
      
      this.initTables();
      this.logger.log(`📦 Banco de dados inicializado em: ${this.dbPath}`, 'DatabaseService');
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      const errorStack = error instanceof Error ? error.stack : undefined;
      this.logger.error(
        `Erro ao inicializar banco de dados: ${errorMessage}`,
        errorStack,
        'DatabaseService',
      );
      throw error;
    }
  }

  /**
   * NOTA: Validação de dados da empresa removida
   * Dados da empresa DEVEM ser preenchidos no formulário (frontend) e salvos no banco de dados
   * Não há mais validação de dados da empresa do .env
   */
  private validarConfiguracaoEmpresa(): void {
    // Dados da empresa não devem estar no .env
    // A validação é feita no EmpresaService quando os dados são salvos no banco
  }

  private initTables() {
    // ============================================
    // TABELA: CADASTRO_CONTRATUAL
    // ============================================
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS cadastro_contratual (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nome_completo TEXT NOT NULL,
        nacionalidade TEXT DEFAULT 'BR',
        estado_civil TEXT CHECK(estado_civil IN ('casado', 'uniao_estavel', 'solteiro', 'viuvo', 'divorciado', 'separado_judicialmente')),
        profissao TEXT,
        data_de_nascimento DATE,
        naturalidade TEXT,
        nome_do_pai TEXT,
        nome_da_mae TEXT,
        rg TEXT,
        orgao_emissor TEXT,
        cpf_cnpj TEXT UNIQUE NOT NULL,
        endereco_completo TEXT,
        bairro TEXT,
        cidade TEXT,
        uf TEXT,
        cep TEXT,
        email TEXT,
        telefone TEXT,
        nome_do_conjuge TEXT,
        data_do_casamento DATE,
        regime_de_bens TEXT,
        livro_do_casamento TEXT,
        folhas TEXT,
        termo_matricula TEXT,
        cartorio_do_casamento TEXT,
        regime_diferente_de_comunhao_parcial INTEGER,
        escritura_de_pacto_antenupcial INTEGER,
        dados_de_registro_do_pacto TEXT,
        uniao_estavel INTEGER,
        dados_da_escritura_publica_de_uniao_estavel TEXT,
        cpf_do_conjuge_companheiro TEXT,
        rg_do_conjuge_companheiro TEXT,
        orgao_emissor_do_conjuge_companheiro TEXT,
        profissao_do_conjuge_companheiro TEXT,
        data_de_nascimento_do_conjuge_companheiro DATE,
        naturalidade_do_conjuge_companheiro TEXT,
        email_do_conjuge_companheiro TEXT,
        telefone_do_conjuge_companheiro TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // ============================================
    // TABELA: CADASTRO_SIMPLIFICADO
    // ============================================
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS cadastro_simplificado (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        cadastro_contratual_id INTEGER NOT NULL,
        nome_completo TEXT NOT NULL,
        cpf_cnpj TEXT NOT NULL,
        endereco TEXT,
        bairro TEXT,
        cidade TEXT,
        uf TEXT,
        cep TEXT,
        email1 TEXT,
        email2 TEXT,
        telefone1 TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (cadastro_contratual_id) REFERENCES cadastro_contratual(id) ON DELETE CASCADE
      );
    `);

    // ============================================
    // TABELA: TERRENOS
    // ============================================
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS terrenos (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        matricula TEXT UNIQUE,
        descricao TEXT,
        lote TEXT,
        quadra TEXT,
        area REAL,
        logradouro TEXT,
        preco REAL NOT NULL,
        condicoes_pagamento TEXT,
        status TEXT DEFAULT 'disponivel' CHECK(status IN ('disponivel', 'reservado', 'vendido')),
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Migração: Adicionar colunas faltantes se não existirem
    try {
      const tableInfo = this.db.prepare("PRAGMA table_info(terrenos)").all() as any[];
      
      // Verificar e adicionar coluna matricula
      const hasMatricula = tableInfo.some((col) => col.name === 'matricula');
      if (!hasMatricula) {
        this.db.exec(`ALTER TABLE terrenos ADD COLUMN matricula TEXT UNIQUE;`);
        this.logger.log('Coluna matricula adicionada a terrenos', 'DatabaseService');
      }

      const hasMetros = tableInfo.some((col) => col.name === 'metros');
      const hasLote = tableInfo.some((col) => col.name === 'lote');
      const hasQuadra = tableInfo.some((col) => col.name === 'quadra');
      const hasArea = tableInfo.some((col) => col.name === 'area');
      const hasLogradouro = tableInfo.some((col) => col.name === 'logradouro');
      const hasPreco = tableInfo.some((col) => col.name === 'preco');
      const hasCusto = tableInfo.some((col) => col.name === 'custo');
      const hasValorBruto = tableInfo.some((col) => col.name === 'valor_bruto');
      const hasValorNominal = tableInfo.some((col) => col.name === 'valor_nominal');

      // Adicionar novas colunas se não existirem
      if (!hasLote) {
        this.db.exec(`ALTER TABLE terrenos ADD COLUMN lote TEXT;`);
      }
      if (!hasQuadra) {
        this.db.exec(`ALTER TABLE terrenos ADD COLUMN quadra TEXT;`);
      }
      if (!hasArea) {
        this.db.exec(`ALTER TABLE terrenos ADD COLUMN area REAL;`);
        // Se metros existir, copiar valores para area
        if (hasMetros) {
          this.db.exec(`UPDATE terrenos SET area = metros WHERE area IS NULL;`);
        }
      }
      if (!hasLogradouro) {
        this.db.exec(`ALTER TABLE terrenos ADD COLUMN logradouro TEXT;`);
      }
      if (!hasPreco) {
        this.db.exec(`ALTER TABLE terrenos ADD COLUMN preco REAL;`);
        // Migrar dados: preco = valor_nominal (ou valor_bruto como fallback)
        if (hasValorNominal || hasValorBruto) {
          this.db.exec(`
            UPDATE terrenos 
            SET preco = COALESCE(valor_nominal, valor_bruto, 0)
            WHERE preco IS NULL
          `);
        }
      }
      if (!hasCusto) {
        this.db.exec(`ALTER TABLE terrenos ADD COLUMN custo REAL;`);
      }

      // Migração: Remover colunas antigas que não pertencem ao terreno
      // Como SQLite não suporta DROP COLUMN diretamente, criamos uma nova tabela sem essas colunas
      // hasValorBruto e hasValorNominal já foram declaradas acima
      const hasValorEntrada = tableInfo.some((col) => col.name === 'valor_entrada');
      const hasQuantidadeParcelas = tableInfo.some((col) => col.name === 'quantidade_parcelas');
      const hasCorrecao = tableInfo.some((col) => col.name === 'correcao');

      // Log para debug
      if (hasValorBruto || hasValorNominal || hasValorEntrada || hasQuantidadeParcelas || hasCorrecao) {
        this.logger.log(
          `Migração detectada: valor_bruto=${hasValorBruto}, valor_nominal=${hasValorNominal}, valor_entrada=${hasValorEntrada}, quantidade_parcelas=${hasQuantidadeParcelas}, correcao=${hasCorrecao}`,
          'DatabaseService',
        );
      }

      // Se existem colunas antigas que não deveriam estar aqui, fazer migração
      if (hasValorBruto || hasValorNominal || hasValorEntrada || hasQuantidadeParcelas || hasCorrecao) {
        try {
          // Verificar se já foi migrado (verificar se existe tabela temporária de migração)
          const migrationCheck = this.db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='terrenos_migrated'").get();
          
          if (!migrationCheck) {
            this.logger.log('Migração: Removendo colunas antigas da tabela terrenos...', 'DatabaseService');
            
            // Desabilitar foreign keys temporariamente
            this.db.exec(`PRAGMA foreign_keys = OFF;`);
            
            // Limpar tabela temporária se existir de tentativa anterior
            const tempTableCheck = this.db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='terrenos_new'").get();
            if (tempTableCheck) {
              this.logger.log('Migração: Removendo tabela temporária terrenos_new de tentativa anterior...', 'DatabaseService');
              this.db.exec(`DROP TABLE IF EXISTS terrenos_new;`);
            }
            
            // Criar nova tabela sem as colunas antigas
            this.db.exec(`
              CREATE TABLE terrenos_new (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                matricula TEXT UNIQUE,
                descricao TEXT,
                lote TEXT,
                quadra TEXT,
                area REAL,
                logradouro TEXT,
                preco REAL NOT NULL,
                condicoes_pagamento TEXT,
                status TEXT DEFAULT 'disponivel' CHECK(status IN ('disponivel', 'reservado', 'vendido')),
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
              );
            `);

            // Copiar dados (apenas colunas que existem na nova tabela)
            this.db.exec(`
              INSERT INTO terrenos_new (
                id, matricula, descricao, lote, quadra, area, logradouro, preco, 
                condicoes_pagamento, status, created_at, updated_at
              )
              SELECT 
                id, codigo, descricao, lote, quadra, area, logradouro, preco, 
                condicoes_pagamento, status, created_at, updated_at
              FROM terrenos;
            `);

            // Remover tabela antiga e renomear nova
            this.db.exec(`DROP TABLE terrenos;`);
            this.db.exec(`ALTER TABLE terrenos_new RENAME TO terrenos;`);

            // Recriar índices
            this.db.exec(`CREATE INDEX IF NOT EXISTS idx_terrenos_matricula ON terrenos(matricula);`);
            this.db.exec(`CREATE INDEX IF NOT EXISTS idx_terrenos_status ON terrenos(status);`);

            // Reabilitar foreign keys
            this.db.exec(`PRAGMA foreign_keys = ON;`);

            // Marcar migração como concluída
            this.db.exec(`CREATE TABLE IF NOT EXISTS terrenos_migrated (id INTEGER PRIMARY KEY, migrated_at DATETIME DEFAULT CURRENT_TIMESTAMP);`);
            const insertCheck = this.db.prepare("SELECT id FROM terrenos_migrated WHERE id = 1").get();
            if (!insertCheck) {
              this.db.exec(`INSERT INTO terrenos_migrated (id) VALUES (1);`);
            }

            this.logger.log('Migração: Colunas antigas removidas da tabela terrenos com sucesso', 'DatabaseService');
          } else {
            this.logger.log('Migração: Tabela terrenos já foi migrada anteriormente', 'DatabaseService');
          }
        } catch (error) {
          // Reabilitar foreign keys em caso de erro
          try {
            this.db.exec(`PRAGMA foreign_keys = ON;`);
          } catch (e) {
            // Ignorar erro ao reabilitar
          }
          this.logger.error(
            `Erro na migração de remoção de colunas antigas: ${error instanceof Error ? error.message : String(error)}`,
            'DatabaseService',
          );
          // Não falhar a inicialização se a migração der erro, mas logar o erro
        }
      }
    } catch (error) {
      // Ignorar erros de migração (colunas já existem)
      this.logger.error(`Erro na migração de terrenos: ${error instanceof Error ? error.message : String(error)}`, 'DatabaseService');
    }

    // Migração: Converter campos booleanos de cadastro_contratual se necessário
    try {
      const cadastroInfo = this.db.prepare("PRAGMA table_info(cadastro_contratual)").all() as any[];
      const hasUniao = cadastroInfo.find((col) => col.name === 'uniao_estavel');
      
      // Se uniao_estavel é TEXT, fazer migração para INTEGER
      if (hasUniao && hasUniao.type === 'TEXT') {
        this.logger.log('Migração: Convertendo campos booleanos de cadastro_contratual de TEXT para INTEGER...', 'DatabaseService');
        
        try {
          // Desabilitar foreign keys temporariamente
          this.db.exec(`PRAGMA foreign_keys = OFF;`);
          
          // Criar tabela nova com tipos corretos
          this.db.exec(`
            CREATE TABLE cadastro_contratual_new (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              nome_completo TEXT NOT NULL,
              nacionalidade TEXT DEFAULT 'BR',
              estado_civil TEXT CHECK(estado_civil IN ('casado', 'uniao_estavel', 'solteiro', 'viuvo', 'divorciado', 'separado_judicialmente')),
              profissao TEXT,
              data_de_nascimento DATE,
              naturalidade TEXT,
              nome_do_pai TEXT,
              nome_da_mae TEXT,
              rg TEXT,
              orgao_emissor TEXT,
              cpf_cnpj TEXT UNIQUE NOT NULL,
              endereco_completo TEXT,
              bairro TEXT,
              cidade TEXT,
              uf TEXT,
              cep TEXT,
              email TEXT,
              telefone TEXT,
              nome_do_conjuge TEXT,
              data_do_casamento DATE,
              regime_de_bens TEXT,
              livro_do_casamento TEXT,
              folhas TEXT,
              termo_matricula TEXT,
              cartorio_do_casamento TEXT,
              regime_diferente_de_comunhao_parcial INTEGER,
              escritura_de_pacto_antenupcial INTEGER,
              dados_de_registro_do_pacto TEXT,
              uniao_estavel INTEGER,
              dados_da_escritura_publica_de_uniao_estavel TEXT,
              cpf_do_conjuge_companheiro TEXT,
              rg_do_conjuge_companheiro TEXT,
              orgao_emissor_do_conjuge_companheiro TEXT,
              profissao_do_conjuge_companheiro TEXT,
              data_de_nascimento_do_conjuge_companheiro DATE,
              naturalidade_do_conjuge_companheiro TEXT,
              email_do_conjuge_companheiro TEXT,
              telefone_do_conjuge_companheiro TEXT,
              created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
              updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
            );
          `);
          
          // Copiar dados da tabela antiga, convertendo os campos
          this.db.exec(`
            INSERT INTO cadastro_contratual_new
            SELECT 
              id,
              nome_completo,
              nacionalidade,
              estado_civil,
              profissao,
              data_de_nascimento,
              naturalidade,
              nome_do_pai,
              nome_da_mae,
              rg,
              orgao_emissor,
              cpf_cnpj,
              endereco_completo,
              bairro,
              cidade,
              uf,
              cep,
              email,
              telefone,
              nome_do_conjuge,
              data_do_casamento,
              regime_de_bens,
              livro_do_casamento,
              folhas,
              termo_matricula,
              cartorio_do_casamento,
              CASE WHEN regime_diferente_de_comunhao_parcial = 'sim' THEN 1 WHEN regime_diferente_de_comunhao_parcial = 'nao' THEN 0 ELSE NULL END,
              CASE WHEN escritura_de_pacto_antenupcial = 'sim' THEN 1 WHEN escritura_de_pacto_antenupcial = 'nao' THEN 0 ELSE NULL END,
              dados_de_registro_do_pacto,
              CASE WHEN uniao_estavel = 'sim' THEN 1 WHEN uniao_estavel = 'nao' THEN 0 ELSE NULL END,
              dados_da_escritura_publica_de_uniao_estavel,
              cpf_do_conjuge_companheiro,
              rg_do_conjuge_companheiro,
              orgao_emissor_do_conjuge_companheiro,
              profissao_do_conjuge_companheiro,
              data_de_nascimento_do_conjuge_companheiro,
              naturalidade_do_conjuge_companheiro,
              email_do_conjuge_companheiro,
              telefone_do_conjuge_companheiro,
              created_at,
              updated_at
            FROM cadastro_contratual;
          `);
          
          // Remover tabela antiga
          this.db.exec(`DROP TABLE cadastro_contratual;`);
          
          // Renomear tabela nova
          this.db.exec(`ALTER TABLE cadastro_contratual_new RENAME TO cadastro_contratual;`);
          
          // Recriar índices
          this.db.exec(`CREATE INDEX IF NOT EXISTS idx_cadastro_cpf ON cadastro_contratual(cpf_cnpj);`);
          
          // Reabilitar foreign keys
          this.db.exec(`PRAGMA foreign_keys = ON;`);
          
          this.logger.log('Migração: Campos booleanos de cadastro_contratual convertidos com sucesso', 'DatabaseService');
        } catch (error) {
          // Reabilitar foreign keys em caso de erro
          try {
            this.db.exec(`PRAGMA foreign_keys = ON;`);
          } catch (e) {
            // Ignorar erro ao reabilitar
          }
          this.logger.error(
            `Erro na migração de cadastro_contratual: ${error instanceof Error ? error.message : String(error)}`,
            'DatabaseService',
          );
        }
      }
    } catch (error) {
      this.logger.error(`Erro ao verificar migração de cadastro_contratual: ${error instanceof Error ? error.message : String(error)}`, 'DatabaseService');
    }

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
        saldo_financiado REAL NOT NULL,
        valor_parcela REAL NOT NULL,
        corretor TEXT,
        taxa REAL DEFAULT 0,
        valor_entrada REAL,
        data_vencimento DATE,
        primeira_parcela REAL,
        saldo_devedor REAL NOT NULL,
        valor_total REAL NOT NULL,
        quantidade_parcelas INTEGER NOT NULL,
        indice_de_reajuste REAL,
        data_do_ultimo_reajuste DATE,
        contrato_especial INTEGER DEFAULT 0,
        é_contrato_antigo INTEGER DEFAULT 0,
        dia_do_vencimento INTEGER,
        status TEXT DEFAULT 'ativo' CHECK(status IN ('ativo', 'inativo', 'cancelado', 'finalizado', 'inadimplente', 'a_vencer', 'vencido')),
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (cliente_id) REFERENCES cadastro_contratual(id) ON DELETE RESTRICT,
        FOREIGN KEY (terreno_id) REFERENCES terrenos(id) ON DELETE RESTRICT
      );
    `);

    // ============================================
    // MIGRAÇÃO: Renomear colunas de data no contrato
    // ============================================
    // SQLite não suporta ALTER COLUMN RENAME diretamente, então usamos a técnica de:
    // 1. Criar tabela temporária com nova estrutura
    // 2. Copiar dados
    // 3. Dropar tabela antiga
    // 4. Renomear temporária para original
    try {
      const contratoColumns = this.db.pragma('table_info(contratos)') as any[];
      const hasOldColumns = contratoColumns.some(col => col.name === 'data_minuta' || col.name === 'vencimento');
      
      if (hasOldColumns) {
        this.logger.log('Iniciando migração de colunas de contrato (data_minuta → data_assinatura, vencimento → data_vencimento)', 'DatabaseService');
        
        // Verificar quais colunas existem
        const hasDataMinuta = contratoColumns.some(col => col.name === 'data_minuta');
        const hasVencimento = contratoColumns.some(col => col.name === 'vencimento');
        
        // Criar tabela temporária com a estrutura correta
        this.db.exec(`
          CREATE TABLE IF NOT EXISTS contratos_new (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            cliente_id INTEGER NOT NULL,
            terreno_id INTEGER NOT NULL,
            numero_contrato TEXT UNIQUE NOT NULL,
            data_assinatura DATE NOT NULL,
            saldo_financiado REAL NOT NULL,
            valor_parcela REAL NOT NULL,
            corretor TEXT,
            taxa REAL DEFAULT 0,
            valor_entrada REAL,
            data_vencimento DATE,
            primeira_parcela REAL,
            saldo_devedor REAL NOT NULL,
            valor_total REAL NOT NULL,
            quantidade_parcelas INTEGER NOT NULL,
            indice_de_reajuste REAL,
            data_do_ultimo_reajuste DATE,
            contrato_especial INTEGER DEFAULT 0,
            é_contrato_antigo INTEGER DEFAULT 0,
            dia_do_vencimento INTEGER,
            status TEXT DEFAULT 'ativo' CHECK(status IN ('ativo', 'inativo', 'cancelado', 'finalizado', 'inadimplente', 'a_vencer', 'vencido')),
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (cliente_id) REFERENCES cadastro_contratual(id) ON DELETE RESTRICT,
            FOREIGN KEY (terreno_id) REFERENCES terrenos(id) ON DELETE RESTRICT
          );
        `);
        
        // Copiar dados das colunas antigas para novas
        const dataMinutaCol = hasDataMinuta ? 'data_minuta' : 'data_assinatura';
        const vencimentoCol = hasVencimento ? 'vencimento' : 'data_vencimento';
        
        this.db.exec(`
          INSERT INTO contratos_new (
            id, cliente_id, terreno_id, numero_contrato, data_assinatura,
            saldo_financiado, valor_parcela, corretor, taxa, valor_entrada,
            data_vencimento, primeira_parcela, saldo_devedor,
            valor_total, quantidade_parcelas, dia_do_vencimento, status, created_at, updated_at
          )
          SELECT 
            id, cliente_id, terreno_id, numero_contrato, ${dataMinutaCol},
            saldo_financiado, valor_parcela, corretor, taxa, valor_entrada,
            ${vencimentoCol}, primeira_parcela, saldo_devedor,
            valor_total, quantidade_parcelas, dia_do_vencimento, status, created_at, updated_at
          FROM contratos;
        `);
        
        // Dropar tabela antiga e índices associados
        this.db.exec(`
          DROP TABLE IF EXISTS contratos;
          ALTER TABLE contratos_new RENAME TO contratos;
        `);
        
        // Recriar índices
        this.db.exec(`
          CREATE INDEX IF NOT EXISTS idx_contratos_cliente ON contratos(cliente_id);
          CREATE INDEX IF NOT EXISTS idx_contratos_terreno ON contratos(terreno_id);
        `);
        
        this.logger.log('✓ Migração de colunas de contrato concluída com sucesso', 'DatabaseService');
      }
    } catch (error) {
      this.logger.warn('Erro ao executar migração de colunas de contrato (pode ser esperado se não há dados antigos)', 'DatabaseService');
    }

    // ============================================
    // MIGRAÇÃO: Remover coluna cliente_nome se existir (não deve estar em contratos)
    // ============================================
    try {
      const contratoColumns = this.db.pragma('table_info(contratos)') as any[];
      const hasClienteNome = contratoColumns.some(col => col.name === 'cliente_nome');
      
      if (hasClienteNome) {
        this.logger.log('Removendo coluna cliente_nome indevida da tabela contratos', 'DatabaseService');
        
        // SQLite não suporta DROP COLUMN diretamente, precisa criar nova tabela
        this.db.exec(`PRAGMA foreign_keys = OFF;`);
        
        this.db.exec(`
          CREATE TABLE IF NOT EXISTS contratos_new (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            cliente_id INTEGER NOT NULL,
            terreno_id INTEGER NOT NULL,
            numero_contrato TEXT UNIQUE NOT NULL,
            data_assinatura DATE NOT NULL,
            saldo_financiado REAL NOT NULL,
            valor_parcela REAL NOT NULL,
            corretor TEXT,
            taxa REAL DEFAULT 0,
            valor_entrada REAL,
            data_vencimento DATE,
            primeira_parcela REAL,
            saldo_devedor REAL NOT NULL,
            valor_total REAL NOT NULL,
            quantidade_parcelas INTEGER NOT NULL,
            indice_de_reajuste REAL,
            data_do_ultimo_reajuste DATE,
            contrato_especial INTEGER DEFAULT 0,
            é_contrato_antigo INTEGER DEFAULT 0,
            dia_do_vencimento INTEGER,
            status TEXT DEFAULT 'ativo' CHECK(status IN ('ativo', 'inativo', 'cancelado', 'finalizado', 'inadimplente', 'a_vencer', 'vencido')),
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (cliente_id) REFERENCES cadastro_contratual(id) ON DELETE RESTRICT,
            FOREIGN KEY (terreno_id) REFERENCES terrenos(id) ON DELETE RESTRICT
          );
        `);
        
        this.db.exec(`
          INSERT INTO contratos_new 
          SELECT id, cliente_id, terreno_id, numero_contrato, data_assinatura, saldo_financiado, valor_parcela,
                 corretor, taxa, valor_entrada, data_vencimento, primeira_parcela,
                 saldo_devedor, valor_total, quantidade_parcelas, indice_de_reajuste, data_do_ultimo_reajuste,
                 contrato_especial, dia_do_vencimento, status, created_at, updated_at
          FROM contratos;
        `);
        
        this.db.exec(`DROP TABLE contratos;`);
        this.db.exec(`ALTER TABLE contratos_new RENAME TO contratos;`);
        this.db.exec(`PRAGMA foreign_keys = ON;`);
        
        this.logger.log('✓ Coluna cliente_nome removida com sucesso', 'DatabaseService');
      }
    } catch (error) {
      this.logger.warn('Erro ao remover coluna cliente_nome (pode ser esperado se não existe)', 'DatabaseService');
    }

    // ============================================
    // MIGRAÇÃO: Adicionar campos indice_de_reajuste e data_do_ultimo_reajuste
    // ============================================
    try {
      const contratoColumns = this.db.pragma('table_info(contratos)') as any[];
      const hasIndiceReajuste = contratoColumns.some(col => col.name === 'indice_de_reajuste');
      const hasDataUltimoReajuste = contratoColumns.some(col => col.name === 'data_do_ultimo_reajuste');
      
      if (!hasIndiceReajuste) {
        this.logger.log('Adicionando coluna indice_de_reajuste à tabela contratos', 'DatabaseService');
        this.db.exec(`ALTER TABLE contratos ADD COLUMN indice_de_reajuste REAL;`);
      }
      
      if (!hasDataUltimoReajuste) {
        this.logger.log('Adicionando coluna data_do_ultimo_reajuste à tabela contratos', 'DatabaseService');
        this.db.exec(`ALTER TABLE contratos ADD COLUMN data_do_ultimo_reajuste DATE;`);
        // Preencher com data de assinatura para contratos existentes
        this.db.exec(`UPDATE contratos SET data_do_ultimo_reajuste = data_assinatura WHERE data_do_ultimo_reajuste IS NULL;`);
      }
    } catch (error) {
      this.logger.warn('Erro ao executar migração de campos de reajuste (pode ser esperado se campos já existem)', 'DatabaseService');
    }

    // ============================================
    // TABELA: BOLETOS
    // ============================================
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS boletos (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        contrato_id INTEGER NOT NULL,
        cliente_id INTEGER NOT NULL,
        cadastro_simplificado_id INTEGER,
        numero_boleto TEXT UNIQUE NOT NULL,
        nosso_numero TEXT,
        parcela INTEGER NOT NULL,
        valor_parcela REAL NOT NULL,
        data_vencimento DATE NOT NULL,
        data_pagamento DATE,
        valor_pago REAL,
        status TEXT DEFAULT 'aberto' CHECK(status IN ('aberto', 'liquidado', 'baixado', 'cancelado', 'vencido', 'rejeitado')),
        codigo_barras TEXT,
        linha_digitavel TEXT,
        observacoes TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (contrato_id) REFERENCES contratos(id) ON DELETE CASCADE,
        FOREIGN KEY (cliente_id) REFERENCES cadastro_contratual(id) ON DELETE RESTRICT,
        FOREIGN KEY (cadastro_simplificado_id) REFERENCES cadastro_simplificado(id) ON DELETE SET NULL
      );
    `);

    // ============================================
    // TABELA: REMESSAS CNAB
    // ============================================
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS dados_empresa (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        tipo_inscricao TEXT NOT NULL CHECK(tipo_inscricao IN ('1', '2')), -- '1' = CPF, '2' = CNPJ
        numero_inscricao TEXT NOT NULL, -- CPF/CNPJ sem formatação
        codigo_transmissao TEXT, -- Código de transmissão do banco
        nome_empresa TEXT NOT NULL, -- Nome da empresa (máx 30 caracteres para CNAB)
        agencia TEXT, -- Agência
        digito_agencia TEXT, -- Dígito da agência
        conta_corrente TEXT, -- Conta corrente
        digito_conta TEXT, -- Dígito da conta
        carteira TEXT, -- Carteira
        codigo_cooperativa TEXT, -- Código da cooperativa (4 dígitos) para Sicoob
        codigo_cliente TEXT, -- Código do cliente/beneficiário (10 dígitos) para Sicoob
        modalidade TEXT, -- Modalidade (2 dígitos) para Sicoob
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Garantir que existe apenas um registro de dados da empresa
    const empresaExists = this.db.prepare('SELECT COUNT(*) as count FROM dados_empresa').get() as { count: number };
    if (empresaExists.count === 0) {
      this.db.exec(`
        INSERT INTO dados_empresa (
          tipo_inscricao, numero_inscricao, codigo_transmissao, nome_empresa,
          agencia, digito_agencia, conta_corrente, digito_conta, carteira,
          codigo_cooperativa, codigo_cliente, modalidade
        ) VALUES (
          '2', '00000000000000', '00000000000000000000', 'EMPRESA LTDA',
          '00000', '', '000000000', '', '01',
          '0001', '0000000001', '01'
        );
      `);
    }

    // ============================================
    // TABELA: REMESSAS_CNAB
    // ============================================
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS remessas_cnab (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        numero_remessa TEXT UNIQUE NOT NULL,
        numero_remessa_original TEXT UNIQUE,
        codigo_empresa TEXT,
        agencia TEXT,
        conta_corrente TEXT,
        data_remessa DATE,
        data_geracao DATE NOT NULL,
        quantidade_boletos INTEGER NOT NULL,
        valor_total REAL NOT NULL,
        status TEXT DEFAULT 'pendente' CHECK(status IN ('pendente', 'enviada', 'processada', 'erro')),
        arquivo_gerado TEXT,
        observacoes TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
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
        data_processamento DATE NOT NULL,
        quantidade_registros INTEGER NOT NULL,
        quantidade_confirmados INTEGER DEFAULT 0,
        quantidade_aceitos INTEGER DEFAULT 0,
        quantidade_apos_baixa INTEGER DEFAULT 0,
        quantidade_baixados INTEGER DEFAULT 0,
        quantidade_em_carteira INTEGER DEFAULT 0,
        quantidade_rejeitados INTEGER DEFAULT 0,
        arquivo_processado TEXT,
        observacoes TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (remessa_id) REFERENCES remessas_cnab(id) ON DELETE SET NULL
      );
    `);

    // Adicionar colunas se não existirem (para databases existentes)
    const colunas = [
      { nome: 'quantidade_confirmados', tipo: 'INTEGER DEFAULT 0' },
      { nome: 'quantidade_apos_baixa', tipo: 'INTEGER DEFAULT 0' },
      { nome: 'quantidade_baixados', tipo: 'INTEGER DEFAULT 0' },
      { nome: 'quantidade_em_carteira', tipo: 'INTEGER DEFAULT 0' },
    ];

    for (const coluna of colunas) {
      try {
        this.db.exec(`
          ALTER TABLE retornos_cnab ADD COLUMN ${coluna.nome} ${coluna.tipo};
        `);
        console.log(`[DATABASE] Coluna ${coluna.nome} adicionada a retornos_cnab`);
      } catch (e: any) {
        // Coluna já existe, ignorar erro
        if (e.message?.includes('duplicate column name')) {
          console.log(`[DATABASE] Coluna ${coluna.nome} já existe em retornos_cnab`);
        }
      }
    }

    // ============================================
    // TABELA: REMESSA_BOLETOS (relacionamento N:N)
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
      -- Índices para cadastro_contratual
      CREATE INDEX IF NOT EXISTS idx_cadastro_contratual_cpf_cnpj ON cadastro_contratual(cpf_cnpj);
      CREATE INDEX IF NOT EXISTS idx_cadastro_contratual_nome ON cadastro_contratual(nome_completo);
      CREATE INDEX IF NOT EXISTS idx_cadastro_contratual_estado_civil ON cadastro_contratual(estado_civil);
      
      -- Índices para cadastro_simplificado
      CREATE INDEX IF NOT EXISTS idx_cadastro_simplificado_cadastro_id ON cadastro_simplificado(cadastro_contratual_id);
      CREATE INDEX IF NOT EXISTS idx_cadastro_simplificado_cpf_cnpj ON cadastro_simplificado(cpf_cnpj);
      
      -- Índices para terrenos
      CREATE INDEX IF NOT EXISTS idx_terrenos_matricula ON terrenos(matricula);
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
      CREATE INDEX IF NOT EXISTS idx_boletos_cadastro_simplificado ON boletos(cadastro_simplificado_id);
      CREATE INDEX IF NOT EXISTS idx_boletos_status ON boletos(status);
      CREATE INDEX IF NOT EXISTS idx_boletos_vencimento ON boletos(data_vencimento);
      
      -- Índices para remessas e retornos
      CREATE INDEX IF NOT EXISTS idx_remessas_numero ON remessas_cnab(numero_remessa);
      CREATE INDEX IF NOT EXISTS idx_remessas_data ON remessas_cnab(data_geracao);
      CREATE INDEX IF NOT EXISTS idx_retornos_numero ON retornos_cnab(numero_retorno);
      CREATE INDEX IF NOT EXISTS idx_retornos_remessa ON retornos_cnab(remessa_id);
      CREATE INDEX IF NOT EXISTS idx_remessa_boletos_remessa ON remessa_boletos(remessa_id);
      CREATE INDEX IF NOT EXISTS idx_remessa_boletos_boleto ON remessa_boletos(boleto_id);
    `);

    // ============================================
    // MIGRAÇÕES - Adicionar campos novos se não existirem
    // ============================================
    this.aplicarMigracoes();
  }

  /**
   * Aplica migrações de banco de dados
   */
  private aplicarMigracoes() {
    try {
      // Verificar se campo valor_pago existe na tabela boletos
      const colunasBoletos = this.db
        .prepare("PRAGMA table_info(boletos)")
        .all() as Array<{ name: string; type: string }>;
      
      const temValorPago = colunasBoletos.some(col => col.name === 'valor_pago');
      if (!temValorPago) {
        this.db.exec(`ALTER TABLE boletos ADD COLUMN valor_pago REAL;`);
      }

      // Verificar se campo observacoes existe na tabela remessas_cnab
      const colunasRemessas = this.db
        .prepare("PRAGMA table_info(remessas_cnab)")
        .all() as Array<{ name: string; type: string }>;
      
      const temObservacoes = colunasRemessas.some(col => col.name === 'observacoes');
      if (!temObservacoes) {
        this.db.exec(`ALTER TABLE remessas_cnab ADD COLUMN observacoes TEXT;`);
      }

      // Migração: Adicionar 'inadimplente' ao CHECK constraint da tabela contratos
      // SQLite não permite alterar CHECK constraints diretamente, então recriamos a tabela
      this.migrarStatusContratos();

      // Migração: Adicionar 'baixado' ao CHECK constraint da tabela boletos
      // SQLite não permite alterar CHECK constraints diretamente, então recriamos a tabela
      this.migrarStatusBoletos();

      // Migração: Adicionar campos Sicoob (cooperativa, código cliente, modalidade)
      this.migrarCamposSicoob();

      // Migração: Adicionar coluna dia_do_vencimento na tabela contratos
      this.adicionarColunaDiaVencimento();
    } catch (error) {
      console.error('Erro ao aplicar migrações:', error);
    }
  }

  /**
   * Migra a tabela contratos para incluir 'inadimplente' no CHECK constraint
   * SQLite não permite alterar CHECK constraints, então recriamos a tabela
   */
  private migrarStatusContratos() {
    try {
      // Verificar se a tabela contratos existe
      const tabelaExiste = this.db
        .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='contratos'")
        .get() as { name: string } | undefined;

      if (!tabelaExiste) {
        return; // Tabela não existe ainda, será criada com o schema correto
      }

      // Verificar o schema atual da tabela para ver se precisa migrar
      const schemaAtual = this.db
        .prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='contratos'")
        .get() as { sql: string } | undefined;

      if (!schemaAtual || schemaAtual.sql.includes("'inadimplente'")) {
        return; // Já tem 'inadimplente' no CHECK constraint ou não foi possível verificar
      }

      this.logger.log('Migrando tabela contratos para incluir status "inadimplente" no CHECK constraint', 'DatabaseService');

      // Usar transação para garantir atomicidade da migração
      // Se qualquer operação falhar, todas serão revertidas automaticamente
      const transaction = this.db.transaction(() => {
        // Criar tabela temporária com o novo schema (incluindo 'inadimplente')
        this.db.exec(`
          CREATE TABLE contratos_new (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            cliente_id INTEGER NOT NULL,
            terreno_id INTEGER NOT NULL,
            numero_contrato TEXT UNIQUE NOT NULL,
            data_minuta DATE NOT NULL,
            saldo_financiado REAL NOT NULL,
            valor_parcela REAL NOT NULL,
            corretor TEXT,
            taxa REAL DEFAULT 0,
            valor_entrada REAL,
            vencimento DATE,
            primeira_parcela REAL,
            saldo_devedor REAL NOT NULL,
            valor_total REAL NOT NULL,
            quantidade_parcelas INTEGER NOT NULL,
            dia_do_vencimento INTEGER,
            status TEXT DEFAULT 'ativo' CHECK(status IN ('ativo', 'inativo', 'cancelado', 'finalizado', 'inadimplente', 'a_vencer', 'vencido')),
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (cliente_id) REFERENCES cadastro_contratual(id) ON DELETE RESTRICT,
            FOREIGN KEY (terreno_id) REFERENCES terrenos(id) ON DELETE RESTRICT
          );
        `);

        // Copiar dados da tabela antiga para a nova
        this.db.exec(`
          INSERT INTO contratos_new SELECT * FROM contratos;
        `);

        // Dropar a tabela antiga (os índices serão removidos automaticamente)
        this.db.exec(`DROP TABLE contratos;`);

        // Renomear a tabela nova para o nome original
        this.db.exec(`ALTER TABLE contratos_new RENAME TO contratos;`);

        // Recriar os índices que foram removidos ao dropar a tabela antiga
        this.db.exec(`
          CREATE INDEX IF NOT EXISTS idx_contratos_cliente ON contratos(cliente_id);
          CREATE INDEX IF NOT EXISTS idx_contratos_terreno ON contratos(terreno_id);
          CREATE INDEX IF NOT EXISTS idx_contratos_numero ON contratos(numero_contrato);
          CREATE INDEX IF NOT EXISTS idx_contratos_data ON contratos(data_minuta);
          CREATE INDEX IF NOT EXISTS idx_contratos_status ON contratos(status);
        `);
      });

      // Executar transação (se qualquer operação falhar, todas serão revertidas automaticamente)
      try {
        transaction();
        this.logger.log('Migração da tabela contratos concluída com sucesso', 'DatabaseService');
      } catch (transactionError) {
        // O rollback é automático quando uma exceção é lançada dentro da transação
        throw transactionError; // Re-lançar o erro para ser capturado pelo catch externo
      }
    } catch (error) {
      this.logger.error(`Erro ao migrar tabela contratos: ${error}`, 'DatabaseService');
      // A transação já foi revertida, então a tabela original está intacta
      // Não é necessário fazer cleanup adicional
    }
  }

  /**
   * Migra a tabela boletos para incluir 'baixado' no CHECK constraint
   * SQLite não permite alterar CHECK constraints, então recriamos a tabela
   */
  private migrarStatusBoletos() {
    try {
      // Verificar se a tabela boletos existe
      const tabelaExiste = this.db
        .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='boletos'")
        .get() as { name: string } | undefined;

      if (!tabelaExiste) {
        return; // Tabela não existe ainda, será criada com o schema correto
      }

      // Verificar o schema atual da tabela para ver se precisa migrar
      const schemaAtual = this.db
        .prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='boletos'")
        .get() as { sql: string } | undefined;

      // Se já tem 'aberto_parcialmente' na constraint, não precisa migrar
      if (schemaAtual && schemaAtual.sql.includes("'aberto_parcialmente'")) {
        return; // Já tem 'aberto_parcialmente' no CHECK constraint
      }

      this.logger.log('Migrando tabela boletos para incluir status "aberto_parcialmente" no CHECK constraint', 'DatabaseService');

      // Usar transação para garantir atomicidade da migração
      // Se qualquer operação falhar, todas serão revertidas automaticamente
      const transaction = this.db.transaction(() => {
        // Criar tabela temporária com o novo schema (incluindo 'baixado')
        this.db.exec(`
          CREATE TABLE boletos_new (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            contrato_id INTEGER NOT NULL,
            cliente_id INTEGER NOT NULL,
            cadastro_simplificado_id INTEGER,
            numero_boleto TEXT UNIQUE NOT NULL,
            nosso_numero TEXT,
            parcela INTEGER NOT NULL,
            valor_parcela REAL NOT NULL,
            data_vencimento DATE NOT NULL,
            data_pagamento DATE,
            valor_pago REAL,
            status TEXT DEFAULT 'aberto' CHECK(status IN ('aberto', 'aberto_parcialmente', 'liquidado', 'baixado', 'cancelado', 'vencido', 'rejeitado')),
            codigo_barras TEXT,
            linha_digitavel TEXT,
            observacoes TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (contrato_id) REFERENCES contratos(id) ON DELETE CASCADE,
            FOREIGN KEY (cliente_id) REFERENCES cadastro_contratual(id) ON DELETE RESTRICT,
            FOREIGN KEY (cadastro_simplificado_id) REFERENCES cadastro_simplificado(id) ON DELETE SET NULL
          );
        `);

        // Copiar dados da tabela antiga para a nova
        this.db.exec(`
          INSERT INTO boletos_new SELECT * FROM boletos;
        `);

        // Dropar a tabela antiga (os índices serão removidos automaticamente)
        this.db.exec(`DROP TABLE boletos;`);

        // Renomear a tabela nova para o nome original
        this.db.exec(`ALTER TABLE boletos_new RENAME TO boletos;`);

        // Recriar os índices que foram removidos ao dropar a tabela antiga
        this.db.exec(`
          CREATE INDEX IF NOT EXISTS idx_boletos_contrato ON boletos(contrato_id);
          CREATE INDEX IF NOT EXISTS idx_boletos_cliente ON boletos(cliente_id);
          CREATE INDEX IF NOT EXISTS idx_boletos_cadastro_simplificado ON boletos(cadastro_simplificado_id);
          CREATE INDEX IF NOT EXISTS idx_boletos_status ON boletos(status);
          CREATE INDEX IF NOT EXISTS idx_boletos_vencimento ON boletos(data_vencimento);
        `);
      });

      // Executar transação (se qualquer operação falhar, todas serão revertidas automaticamente)
      try {
        transaction();
        this.logger.log('Migração da tabela boletos concluída com sucesso', 'DatabaseService');
      } catch (transactionError) {
        // O rollback é automático quando uma exceção é lançada dentro da transação
        throw transactionError; // Re-lançar o erro para ser capturado pelo catch externo
      }
    } catch (error) {
      this.logger.error(`Erro ao migrar tabela boletos: ${error}`, 'DatabaseService');
      // A transação já foi revertida, então a tabela original está intacta
      // Não é necessário fazer cleanup adicional
    }
  }

  /**
   * Migra a tabela dados_empresa para adicionar campos Sicoob
   * Adiciona: codigo_cooperativa, codigo_cliente, modalidade
   */
  private migrarCamposSicoob() {
    try {
      // Verificar se a tabela dados_empresa existe
      const tabelaExiste = this.db
        .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='dados_empresa'")
        .get() as { name: string } | undefined;

      if (!tabelaExiste) {
        return; // Tabela não existe ainda, será criada com os campos corretos
      }

      // Verificar quais colunas já existem
      const colunas = this.db
        .prepare("PRAGMA table_info(dados_empresa)")
        .all() as Array<{ name: string; type: string }>;

      const temCooperativa = colunas.some(col => col.name === 'codigo_cooperativa');
      const temCodigoCliente = colunas.some(col => col.name === 'codigo_cliente');
      const temModalidade = colunas.some(col => col.name === 'modalidade');

      // Adicionar colunas que não existem
      if (!temCooperativa) {
        this.db.exec(`ALTER TABLE dados_empresa ADD COLUMN codigo_cooperativa TEXT;`);
        this.logger.log('Coluna codigo_cooperativa adicionada à tabela dados_empresa', 'DatabaseService');
      }

      if (!temCodigoCliente) {
        this.db.exec(`ALTER TABLE dados_empresa ADD COLUMN codigo_cliente TEXT;`);
        this.logger.log('Coluna codigo_cliente adicionada à tabela dados_empresa', 'DatabaseService');
      }

      if (!temModalidade) {
        this.db.exec(`ALTER TABLE dados_empresa ADD COLUMN modalidade TEXT;`);
        this.logger.log('Coluna modalidade adicionada à tabela dados_empresa', 'DatabaseService');
      }

      // Se todas as colunas já existem, não precisa fazer nada
      if (temCooperativa && temCodigoCliente && temModalidade) {
        return;
      }

      this.logger.log('Migração dos campos Sicoob concluída com sucesso', 'DatabaseService');
    } catch (error) {
      this.logger.error(`Erro ao migrar campos Sicoob: ${error}`, 'DatabaseService');
    }
  }

  /**
   * Adiciona coluna dia_do_vencimento na tabela contratos se não existir
   */
  private adicionarColunaDiaVencimento(): void {
    try {
      // Verificar se a tabela contratos existe
      const tabelaExiste = this.db
        .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='contratos'")
        .get() as { name: string } | undefined;

      if (!tabelaExiste) {
        return; // Tabela não existe ainda, será criada com o campo correto
      }

      // Verificar se coluna já existe
      const colunas = this.db
        .prepare("PRAGMA table_info(contratos)")
        .all() as Array<{ name: string; type: string }>;

      const temDiaVencimento = colunas.some(col => col.name === 'dia_do_vencimento');

      if (!temDiaVencimento) {
        this.logger.log('Adicionando coluna dia_do_vencimento na tabela contratos...', 'DatabaseService');
        this.db.exec(`ALTER TABLE contratos ADD COLUMN dia_do_vencimento INTEGER DEFAULT 1 NOT NULL;`);
        this.logger.log('Coluna dia_do_vencimento adicionada com sucesso!', 'DatabaseService');
      }
    } catch (error) {
      this.logger.error(
        `Erro ao adicionar coluna dia_do_vencimento: ${error instanceof Error ? error.message : String(error)}`,
        'DatabaseService',
      );
    }
  }

  getDb(): Database.Database {
    return this.db;
  }

  getDbPath(): string {
    return this.dbPath;
  }
}
