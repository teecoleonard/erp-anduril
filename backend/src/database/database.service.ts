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
    // Define localização do banco (AppData no Windows)
    this.dbPath = process.env.NODE_ENV === 'production'
      ? path.join(os.homedir(), 'AppData', 'Roaming', 'erp-anduril', 'database.sqlite')
      : path.join(process.cwd(), 'database.sqlite');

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
   * Valida configuração de empresa no .env na inicialização
   * Fail-fast para evitar erros em runtime durante geração de CNAB
   */
  private validarConfiguracaoEmpresa(): void {
    const tipoInscricao = process.env.EMPRESA_TIPO_INSCRICAO || '2';
    const numeroInscricao = process.env.EMPRESA_NUMERO_INSCRICAO || '00000000000000';

    // Apenas validar se os valores foram explicitamente configurados no .env
    // (se forem valores padrão, serão validados no momento do uso)
    if (process.env.EMPRESA_NUMERO_INSCRICAO) {
      if (tipoInscricao === '1') {
        if (!validarCPF(numeroInscricao)) {
          throw new BadRequestException(
            `CPF da empresa inválido em EMPRESA_NUMERO_INSCRICAO: ${numeroInscricao}. Verifique a configuração no arquivo .env`,
          );
        }
        this.logger.log('✓ CPF da empresa validado com sucesso', 'DatabaseService');
      } else if (tipoInscricao === '2') {
        if (!validarCNPJ(numeroInscricao)) {
          throw new BadRequestException(
            `CNPJ da empresa inválido em EMPRESA_NUMERO_INSCRICAO: ${numeroInscricao}. Verifique a configuração no arquivo .env`,
          );
        }
        this.logger.log('✓ CNPJ da empresa validado com sucesso', 'DatabaseService');
      }
    }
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
        regime_diferente_de_comunhao_parcial TEXT CHECK(regime_diferente_de_comunhao_parcial IN ('sim', 'nao')),
        escritura_de_pacto_antenupcial TEXT CHECK(escritura_de_pacto_antenupcial IN ('sim', 'nao')),
        dados_de_registro_do_pacto TEXT,
        uniao_estavel TEXT CHECK(uniao_estavel IN ('sim', 'nao')),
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
        codigo TEXT UNIQUE NOT NULL,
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

    // Migração: Adicionar novas colunas e migrar dados
    try {
      const tableInfo = this.db.prepare("PRAGMA table_info(terrenos)").all() as any[];
      const hasMetros = tableInfo.some((col) => col.name === 'metros');
      const hasLote = tableInfo.some((col) => col.name === 'lote');
      const hasQuadra = tableInfo.some((col) => col.name === 'quadra');
      const hasArea = tableInfo.some((col) => col.name === 'area');
      const hasLogradouro = tableInfo.some((col) => col.name === 'logradouro');
      const hasPreco = tableInfo.some((col) => col.name === 'preco');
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

      // NOTA: SQLite não suporta DROP COLUMN diretamente
      // Os campos antigos (valor_bruto, valor_nominal, valor_entrada, quantidade_parcelas, correcao)
      // permanecerão no banco mas não serão mais usados pelo código
      // Podem ser removidos manualmente em uma migração futura se necessário
    } catch (error) {
      // Ignorar erros de migração (colunas já existem)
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
        data_minuta DATE NOT NULL,
        saldo_financiado REAL NOT NULL,
        valor_parcela REAL NOT NULL,
        corretor TEXT,
        taxa REAL DEFAULT 0,
        valor_entrada REAL,
        prazo INTEGER NOT NULL,
        prazo_nominal INTEGER NOT NULL,
        vencimento DATE,
        primeira_parcela REAL,
        saldo_devedor REAL NOT NULL,
        valor_total REAL NOT NULL,
        quantidade_parcelas INTEGER NOT NULL,
        status TEXT DEFAULT 'ativo' CHECK(status IN ('ativo', 'inativo', 'cancelado', 'finalizado', 'inadimplente')),
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (cliente_id) REFERENCES cadastro_contratual(id) ON DELETE RESTRICT,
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
          agencia, digito_agencia, conta_corrente, digito_conta, carteira
        ) VALUES (
          '2', '00000000000000', '00000000000000000000', 'EMPRESA LTDA',
          '00000', '', '000000000', '', '01'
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
        quantidade_aceitos INTEGER DEFAULT 0,
        quantidade_rejeitados INTEGER DEFAULT 0,
        arquivo_processado TEXT,
        observacoes TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (remessa_id) REFERENCES remessas_cnab(id) ON DELETE SET NULL
      );
    `);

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
      CREATE INDEX IF NOT EXISTS idx_terrenos_codigo ON terrenos(codigo);
      CREATE INDEX IF NOT EXISTS idx_terrenos_status ON terrenos(status);
      
      -- Índices para contratos
      CREATE INDEX IF NOT EXISTS idx_contratos_cliente ON contratos(cliente_id);
      CREATE INDEX IF NOT EXISTS idx_contratos_terreno ON contratos(terreno_id);
      CREATE INDEX IF NOT EXISTS idx_contratos_numero ON contratos(numero_contrato);
      CREATE INDEX IF NOT EXISTS idx_contratos_data ON contratos(data_minuta);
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
            prazo INTEGER NOT NULL,
            prazo_nominal INTEGER NOT NULL,
            vencimento DATE,
            primeira_parcela REAL,
            saldo_devedor REAL NOT NULL,
            valor_total REAL NOT NULL,
            quantidade_parcelas INTEGER NOT NULL,
            status TEXT DEFAULT 'ativo' CHECK(status IN ('ativo', 'inativo', 'cancelado', 'finalizado', 'inadimplente')),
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

      if (!schemaAtual || schemaAtual.sql.includes("'baixado'")) {
        return; // Já tem 'baixado' no CHECK constraint ou não foi possível verificar
      }

      this.logger.log('Migrando tabela boletos para incluir status "baixado" no CHECK constraint', 'DatabaseService');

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

  getDb(): Database.Database {
    return this.db;
  }

  getDbPath(): string {
    return this.dbPath;
  }
}
