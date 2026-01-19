const Database = require('better-sqlite3');
const path = require('path');

const dbPath = path.join(__dirname, 'database.sqlite');
const db = new Database(dbPath);

console.log('🔄 Atualizando status dos terrenos com contratos...\n');

// Atualizar terrenos que têm contratos para VENDIDO
const updateTerrenos = db.prepare(`
  UPDATE terrenos 
  SET status = 'vendido', updated_at = CURRENT_TIMESTAMP
  WHERE id IN (
    SELECT DISTINCT terreno_id FROM contratos WHERE status != 'cancelado'
  )
`);

const result = updateTerrenos.run();
console.log(`✅ ${result.changes} terreno(s) atualizado(s) para VENDIDO\n`);

// Mostrar o estado atual
const terrenos = db.prepare(`
  SELECT t.id, t.codigo, t.status, COUNT(c.id) as total_contratos
  FROM terrenos t
  LEFT JOIN contratos c ON t.id = c.terreno_id
  GROUP BY t.id
  ORDER BY t.id
`).all();

console.log('📊 Status atual dos terrenos:');
console.log('━'.repeat(70));
terrenos.forEach(t => {
  const statusEmoji = t.status === 'vendido' ? '🔴' : t.status === 'reservado' ? '🟡' : '🟢';
  console.log(`${statusEmoji} ID: ${t.id} | Código: ${t.codigo} | Status: ${t.status} | Contratos: ${t.total_contratos}`);
});
console.log('━'.repeat(70));

db.close();
console.log('\n✨ Atualização concluída!');
