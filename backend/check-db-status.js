const Database = require('better-sqlite3');
const db = new Database('./database.sqlite');

console.log('🔍 Verificando status dos contratos no banco:\n');

const contratos = db.prepare(`
  SELECT id, numero_contrato, data_vencimento, status 
  FROM contratos 
  ORDER BY id
`).all();

contratos.forEach(c => {
  console.log(`ID: ${c.id} | ${c.numero_contrato} | Data: ${c.data_vencimento} | Status BD: "${c.status}"`);
});

console.log('\n⚠️  NOTA: Os status "vencido" e "a_vencer" são atualizados');
console.log('   automaticamente pelo backend quando os dados são consultados.');
console.log('   No banco aparecem como "ativo" até a requisição ser feita.');

db.close();
