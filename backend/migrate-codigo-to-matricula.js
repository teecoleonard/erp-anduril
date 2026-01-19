const Database = require('better-sqlite3');
const path = require('path');

// Caminho do banco de dados
const dbPath = path.join(process.cwd(), 'database.sqlite');

console.log(`🔄 Iniciando migração de 'codigo' para 'matricula' em ${dbPath}...`);

try {
  const db = new Database(dbPath);

  // Desabilitar foreign keys ANTES de fazer qualquer operação
  db.pragma('foreign_keys = OFF');

  // Verificar se a coluna 'codigo' existe
  const tableInfo = db.prepare("PRAGMA table_info(terrenos)").all();
  const hasCodigoColumn = tableInfo.some((col) => col.name === 'codigo');
  const hasMatriculaColumn = tableInfo.some((col) => col.name === 'matricula');

  if (!hasCodigoColumn) {
    console.log('✅ Coluna "codigo" não existe - migração já foi realizada ou banco novo');
    db.pragma('foreign_keys = ON');
    db.close();
    process.exit(0);
  }

  if (hasMatriculaColumn && !hasCodigoColumn) {
    console.log('✅ Migração já foi realizada - coluna "matricula" já existe');
    db.pragma('foreign_keys = ON');
    db.close();
    process.exit(0);
  }

  console.log('📋 Colunas encontradas antes da migração:');
  tableInfo.forEach((col) => {
    console.log(`   - ${col.name} (${col.type})`);
  });

  console.log('\n🔧 Executando migração...');

  // Criar tabela temporária sem a coluna 'codigo' e com 'matricula'
  db.exec(`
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

  console.log('   ✓ Tabela temporária criada');

  // Copiar dados de 'codigo' para 'matricula'
  db.exec(`
    INSERT INTO terrenos_new (
      id, matricula, descricao, lote, quadra, area, logradouro, preco, 
      condicoes_pagamento, status, created_at, updated_at
    )
    SELECT 
      id, codigo, descricao, lote, quadra, area, logradouro, preco, 
      condicoes_pagamento, status, created_at, updated_at
    FROM terrenos;
  `);

  console.log('   ✓ Dados copiados de codigo para matricula');

  // Remover tabela antiga
  db.exec('DROP TABLE terrenos;');
  console.log('   ✓ Tabela antiga removida');

  // Renomear tabela nova
  db.exec('ALTER TABLE terrenos_new RENAME TO terrenos;');
  console.log('   ✓ Tabela nova renomeada para terrenos');

  // Recriar índices
  db.exec('CREATE INDEX IF NOT EXISTS idx_terrenos_matricula ON terrenos(matricula);');
  db.exec('CREATE INDEX IF NOT EXISTS idx_terrenos_status ON terrenos(status);');
  console.log('   ✓ Índices recriados');

  // Reabilitar foreign keys
  db.pragma('foreign_keys = ON');

  console.log('\n✅ Migração concluída com sucesso!');

  // Verificar coluna após migração
  const tableInfoAfter = db.prepare("PRAGMA table_info(terrenos)").all();
  console.log('\n📋 Colunas após migração:');
  tableInfoAfter.forEach((col) => {
    console.log(`   - ${col.name} (${col.type})`);
  });

  db.close();
  console.log('\n🎉 Banco de dados atualizado com sucesso!');
} catch (error) {
  console.error('❌ Erro durante a migração:', error.message);
  process.exit(1);
}
