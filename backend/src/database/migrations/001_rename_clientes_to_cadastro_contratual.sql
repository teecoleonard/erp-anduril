-- ============================================
-- MIGRAÇÃO 001: Renomear clientes para cadastro_contratual
-- e criar tabela cadastro_simplificado
-- ============================================

-- Passo 1: Criar nova tabela cadastro_contratual com estrutura completa
CREATE TABLE IF NOT EXISTS cadastro_contratual (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  
  -- Dados básicos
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
  
  -- Endereço
  endereco_completo TEXT,
  bairro TEXT,
  cidade TEXT,
  uf TEXT,
  cep TEXT,
  email TEXT,
  telefone TEXT,
  
  -- Dados do cônjuge/companheiro (apenas para casado ou união estável)
  nome_do_conjuge TEXT,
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

-- Passo 2: Migrar dados existentes de clientes para cadastro_contratual
INSERT INTO cadastro_contratual (
  id,
  nome_completo,
  cpf_cnpj,
  email,
  telefone,
  endereco_completo,
  cidade,
  uf,
  cep,
  created_at,
  updated_at
)
SELECT 
  id,
  nome,
  cpf,
  email,
  telefone,
  endereco,
  cidade,
  estado,
  cep,
  created_at,
  updated_at
FROM clientes;

-- Passo 3: Atualizar foreign keys nas tabelas dependentes
-- Primeiro, remover as foreign keys antigas
-- (SQLite não suporta DROP CONSTRAINT diretamente, então precisamos recriar as tabelas)

-- Passo 4: Criar tabela cadastro_simplificado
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

-- Passo 5: Popular cadastro_simplificado com dados iniciais do cadastro_contratual
INSERT INTO cadastro_simplificado (
  cadastro_contratual_id,
  nome_completo,
  cpf_cnpj,
  endereco,
  bairro,
  cidade,
  uf,
  cep,
  email1,
  telefone1
)
SELECT 
  id,
  nome_completo,
  cpf_cnpj,
  endereco_completo,
  bairro,
  cidade,
  uf,
  cep,
  email,
  telefone
FROM cadastro_contratual;

-- Passo 6: Criar índices
CREATE INDEX IF NOT EXISTS idx_cadastro_contratual_cpf_cnpj ON cadastro_contratual(cpf_cnpj);
CREATE INDEX IF NOT EXISTS idx_cadastro_contratual_nome ON cadastro_contratual(nome_completo);
CREATE INDEX IF NOT EXISTS idx_cadastro_simplificado_cadastro_id ON cadastro_simplificado(cadastro_contratual_id);
CREATE INDEX IF NOT EXISTS idx_cadastro_simplificado_cpf_cnpj ON cadastro_simplificado(cpf_cnpj);

