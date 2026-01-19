const Database = require('better-sqlite3');
const db = new Database('./database.sqlite');

console.log('🧪 Testando status automatizado...\n');

try {
  // Buscar contratos existentes
  const contratos = db.prepare(`
    SELECT id, numero_contrato, data_vencimento, status 
    FROM contratos 
    ORDER BY id DESC 
    LIMIT 5
  `).all();

  if (contratos.length === 0) {
    console.log('❌ Nenhum contrato encontrado no banco de dados');
  } else {
    console.log('📋 Contratos existentes:');
    contratos.forEach(c => {
      console.log(`   ID: ${c.id}, Número: ${c.numero_contrato}, Data Vencimento: ${c.data_vencimento}, Status Atual: ${c.status}`);
    });
  }

  // Criar um contrato de teste com data próxima (a_vencer)
  console.log('\n🆕 Criando contratos de teste com datas específicas...\n');
  
  const hoje = new Date();
  const amanha = new Date(hoje);
  amanha.setDate(amanha.getDate() + 1);
  
  const em20Dias = new Date(hoje);
  em20Dias.setDate(em20Dias.getDate() + 20);
  
  const em40Dias = new Date(hoje);
  em40Dias.setDate(em40Dias.getDate() + 40);
  
  const ontemStr = new Date(hoje.getTime() - 24*60*60*1000).toISOString().split('T')[0];
  const amanhaStr = amanha.toISOString().split('T')[0];
  const em20DiasStr = em20Dias.toISOString().split('T')[0];
  const em40DiasStr = em40Dias.toISOString().split('T')[0];

  // Obter o primeiro cliente e terreno
  const cliente = db.prepare('SELECT id FROM cadastro_contratual LIMIT 1').get();
  const terreno = db.prepare('SELECT id FROM terrenos LIMIT 1').get();

  if (!cliente || !terreno) {
    console.log('❌ Não há cliente ou terreno disponível para criar contratos de teste');
  } else {
    const insertContrato = db.prepare(`
      INSERT INTO contratos (
        cliente_id, terreno_id, numero_contrato, data_assinatura,
        saldo_financiado, valor_parcela, corretor, taxa, valor_entrada,
        prazo, prazo_nominal, data_vencimento, primeira_parcela,
        saldo_devedor, valor_total, quantidade_parcelas, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    // Contrato que já venceu (vencido)
    try {
      const r1 = insertContrato.run(
        cliente.id, terreno.id, 'CT-TEST-VENCIDO', '2024-01-01',
        100000, 1666.67, 'Teste', 0.5, 25000,
        60, 60, ontemStr, 1666.67,
        100000, 125000, 60, 'ativo'
      );
      console.log(`✅ Contrato VENCIDO criado (ID: ${r1.lastInsertRowid}, vencimento: ${ontemStr})`);
    } catch (e) {
      console.log(`⚠️ Não pude criar contrato vencido: ${e.message}`);
    }

    // Contrato que vence em 20 dias (a_vencer)
    try {
      const r2 = insertContrato.run(
        cliente.id, terreno.id, 'CT-TEST-A_VENCER', '2024-01-01',
        100000, 1666.67, 'Teste', 0.5, 25000,
        60, 60, em20DiasStr, 1666.67,
        100000, 125000, 60, 'ativo'
      );
      console.log(`✅ Contrato A_VENCER criado (ID: ${r2.lastInsertRowid}, vencimento: ${em20DiasStr})`);
    } catch (e) {
      console.log(`⚠️ Não pude criar contrato a_vencer: ${e.message}`);
    }

    // Contrato que vence em 40 dias (ativo)
    try {
      const r3 = insertContrato.run(
        cliente.id, terreno.id, 'CT-TEST-ATIVO', '2024-01-01',
        100000, 1666.67, 'Teste', 0.5, 25000,
        60, 60, em40DiasStr, 1666.67,
        100000, 125000, 60, 'ativo'
      );
      console.log(`✅ Contrato ATIVO criado (ID: ${r3.lastInsertRowid}, vencimento: ${em40DiasStr})`);
    } catch (e) {
      console.log(`⚠️ Não pude criar contrato ativo: ${e.message}`);
    }
  }

  console.log('\n✨ Teste completado!');
  console.log('💡 Os status "a_vencer" e "vencido" serão atualizados automaticamente');
  console.log('   quando o backend buscar os contratos (método findAll/findOne)');

} catch (error) {
  console.error('❌ Erro ao testar:', error.message);
} finally {
  db.close();
}
