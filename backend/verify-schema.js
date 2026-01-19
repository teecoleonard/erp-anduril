const Database = require('better-sqlite3');
const db = new Database('./database.sqlite');

console.log('🔍 Verificando schema do banco...\n');

const constraints = db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='contratos'").get();
if (constraints && constraints.sql) {
  const checkMatch = constraints.sql.match(/CHECK\([^)]+\)/);
  console.log('✅ CHECK Constraint encontrada:');
  console.log(checkMatch ? checkMatch[0] : 'Não encontrada');
  
  if (checkMatch && checkMatch[0].includes('a_vencer') && checkMatch[0].includes('vencido')) {
    console.log('\n✅ Novo schema com a_vencer e vencido: OK');
  } else {
    console.log('\n❌ Schema ainda tem constraint antiga!');
  }
}

db.close();
