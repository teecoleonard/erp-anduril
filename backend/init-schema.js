const Database = require('better-sqlite3');
const path = require('path');

const dbPath = path.join(__dirname, 'database.sqlite');
const db = new Database(dbPath);

console.log('🔨 Criando schema do banco de dados...\n');

// TABELA: CADASTRO_CONTRATUAL
db.exec(`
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

// TABELA: TERRENOS
db.exec(`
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

// TABELA: CONTRATOS
db.exec(`
  CREATE TABLE IF NOT EXISTS contratos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    cliente_id INTEGER NOT NULL,
    terreno_id INTEGER NOT NULL,
    numero_contrato TEXT UNIQUE NOT NULL,
    data_assinatura DATE NOT NULL,
    saldo_financiado REAL,
    valor_parcela REAL,
    corretor TEXT,
    taxa REAL DEFAULT 0,
    valor_entrada REAL,
    prazo INTEGER,
    prazo_nominal INTEGER,
    data_vencimento DATE,
    primeira_parcela REAL,
    saldo_devedor REAL,
    valor_total REAL NOT NULL,
    quantidade_parcelas INTEGER NOT NULL,
    indice_de_reajuste REAL,
    data_do_ultimo_reajuste DATE,
    status TEXT DEFAULT 'ativo' CHECK(status IN ('ativo', 'inativo', 'cancelado', 'finalizado', 'inadimplente', 'a_vencer', 'vencido')),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (cliente_id) REFERENCES cadastro_contratual(id) ON DELETE CASCADE,
    FOREIGN KEY (terreno_id) REFERENCES terrenos(id) ON DELETE CASCADE
  );
`);

// TABELA: BOLETOS
db.exec(`
  CREATE TABLE IF NOT EXISTS boletos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    contrato_id INTEGER NOT NULL,
    numero_boleto TEXT UNIQUE NOT NULL,
    numero_parcela INTEGER NOT NULL,
    data_vencimento DATE NOT NULL,
    valor_nominal REAL NOT NULL,
    multa REAL DEFAULT 0,
    juros REAL DEFAULT 0,
    desconto REAL DEFAULT 0,
    valor_final REAL,
    data_pagamento DATE,
    valor_pagamento REAL,
    forma_pagamento TEXT,
    localizado_em TEXT,
    observacoes TEXT,
    status TEXT DEFAULT 'pendente' CHECK(status IN ('pendente', 'pago', 'vencido', 'cancelado')),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (contrato_id) REFERENCES contratos(id) ON DELETE CASCADE
  );
`);

// TABELA: EMPRESA
db.exec(`
  CREATE TABLE IF NOT EXISTS empresa (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    razao_social TEXT,
    nome_fantasia TEXT,
    cnpj TEXT,
    endereco TEXT,
    bairro TEXT,
    cidade TEXT,
    uf TEXT,
    cep TEXT,
    telefone TEXT,
    email TEXT,
    inscricao_estadual TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
`);

console.log('✅ Schema criado com sucesso!\n');
db.close();
