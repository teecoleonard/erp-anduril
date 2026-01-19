const Database = require('better-sqlite3');
const db = new Database('./database.sqlite');

console.log('📊 Relatório Final de Contratos\n');
console.log('=' .repeat(80));

const contratos = db.prepare(`
  SELECT id, numero_contrato, data_vencimento, status 
  FROM contratos 
  ORDER BY id
`).all();

contratos.forEach(c => {
  let expected = '?';
  const hoje = new Date('2026-01-19');
  const vencimento = new Date(c.data_vencimento);
  
  if (vencimento < hoje) {
    expected = 'vencido';
  } else {
    const dias = Math.floor((vencimento - hoje) / (1000*60*60*24));
    if (dias <= 30) {
      expected = 'a_vencer';
    } else {
      expected = 'ativo';
    }
  }
  
  const status = c.status === expected ? '✅' : '⚠️ ';
  console.log(`${status} ID: ${c.id.toString().padEnd(2)} | ${c.numero_contrato.padEnd(18)} | Vence: ${c.data_vencimento} | Status: ${c.status.padEnd(10)} (esperado: ${expected})`);
});

console.log('=' .repeat(80));
console.log('\n💾 Database criado com sucesso!');
console.log('🔄 Os status serão atualizados automaticamente quando o backend buscar os contratos');

db.close();
