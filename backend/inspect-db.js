const Database = require('better-sqlite3');
const db = new Database('./database.sqlite');

console.log('=== TABELAS NO BANCO ===');
const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").all();
tables.forEach(t => console.log('- ' + t.name));

console.log('\n=== ESTRUTURA DA TABELA: contratos ===');
const schema = db.pragma('table_info(contratos)');
schema.forEach(col => console.log(`${col.name.padEnd(30)} (${col.type})`));

console.log('\n=== ESTRUTURA DA TABELA: cadastro_contratual ===');
const schemaCadastro = db.pragma('table_info(cadastro_contratual)');
schemaCadastro.forEach(col => console.log(`${col.name.padEnd(40)} (${col.type})`));

console.log('\n=== ESTRUTURA DA TABELA: terrenos ===');
const schemaTerrenos = db.pragma('table_info(terrenos)');
schemaTerrenos.forEach(col => console.log(`${col.name.padEnd(30)} (${col.type})`));

console.log('\n=== DADOS EM contratos ===');
const contratos = db.prepare('SELECT id, numero_contrato, cliente_id, terreno_id, saldo_devedor, indice_de_reajuste, data_do_ultimo_reajuste FROM contratos LIMIT 5').all();
if (contratos.length > 0) {
  console.log(JSON.stringify(contratos, null, 2));
} else {
  console.log('Nenhum contrato no banco');
}

console.log('\n=== DADOS EM cadastro_contratual ===');
const clientes = db.prepare('SELECT id, nome_completo, cpf_cnpj, email, telefone FROM cadastro_contratual LIMIT 3').all();
if (clientes.length > 0) {
  console.log(JSON.stringify(clientes, null, 2));
} else {
  console.log('Nenhum cliente no banco');
}

console.log('\n=== DADOS EM terrenos ===');
const terrenos = db.prepare('SELECT id, codigo, descricao, preco, status FROM terrenos LIMIT 3').all();
if (terrenos.length > 0) {
  console.log(JSON.stringify(terrenos, null, 2));
} else {
  console.log('Nenhum terreno no banco');
}

console.log('\n=== ESTATÍSTICAS ===');
const statsContratos = db.prepare('SELECT COUNT(*) as count FROM contratos').get();
const statsClientes = db.prepare('SELECT COUNT(*) as count FROM cadastro_contratual').get();
const statsTerrenos = db.prepare('SELECT COUNT(*) as count FROM terrenos').get();
console.log(`Contratos: ${statsContratos.count}`);
console.log(`Clientes: ${statsClientes.count}`);
console.log(`Terrenos: ${statsTerrenos.count}`);

db.close();
