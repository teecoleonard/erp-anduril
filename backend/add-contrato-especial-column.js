const Database = require('better-sqlite3');
const path = require('path');

const dbPath = path.join(__dirname, 'database.sqlite');
const db = new Database(dbPath);

console.log('🔧 Adicionando coluna contrato_especial...\n');

try {
  db.exec(`
    ALTER TABLE contratos ADD COLUMN contrato_especial INTEGER DEFAULT 0;
  `);
  console.log('✅ Coluna contrato_especial adicionada com sucesso!');
} catch (error) {
  if (error.message.includes('duplicate column name')) {
    console.log('⚠️  Coluna contrato_especial já existe!');
  } else {
    console.error('❌ Erro:', error.message);
  }
}

db.close();
