const { spawn } = require('child_process');
const Database = require('better-sqlite3');
const fs = require('fs');

console.log('🚀 Iniciando backend para criar database...\n');

// Remove database se existir
const dbPath = './database.sqlite';
if (fs.existsSync(dbPath)) {
  fs.unlinkSync(dbPath);
}

const backend = spawn('node', ['dist/main.js']);

setTimeout(() => {
  console.log('⏹️  Parando backend...');
  backend.kill();
  
  setTimeout(() => {
    console.log('\n🔍 Verificando schema do banco...\n');
    
    if (fs.existsSync(dbPath)) {
      const db = new Database(dbPath);
      const constraints = db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='contratos'").get();
      
      if (constraints && constraints.sql) {
        const checkMatch = constraints.sql.match(/CHECK\([^)]+\)/);
        console.log('✅ CHECK Constraint encontrada:');
        console.log(checkMatch ? checkMatch[0] : 'Não encontrada');
        
        if (checkMatch && checkMatch[0].includes('a_vencer') && checkMatch[0].includes('vencido')) {
          console.log('\n✅ Novo schema com a_vencer e vencido: OK!');
          console.log('💾 Database pronto para uso');
        } else {
          console.log('\n❌ Schema ainda tem constraint antiga!');
        }
      }
      
      db.close();
    }
  }, 1000);
}, 4000);
