const Database = require('better-sqlite3');
const db = new Database('./database.sqlite');

console.log('🔄 Inserindo dados de teste...\n');

// Desabilitar verificação de chave estrangeira temporariamente
db.pragma('foreign_keys = OFF');

try {
  // 1. Inserir Cliente
  console.log('📝 Criando cliente...');
  const insertCliente = db.prepare(`
    INSERT INTO cadastro_contratual (
      nome_completo, cpf_cnpj, nacionalidade, estado_civil, profissao,
      data_de_nascimento, naturalidade, nome_do_pai, nome_da_mae, rg,
      orgao_emissor, endereco_completo, bairro, cidade, uf, cep,
      email, telefone, nome_do_conjuge, data_do_casamento, regime_de_bens
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  
  const clienteResult = insertCliente.run(
    'João Silva Santos',           // nome_completo
    '12345678901234',              // cpf_cnpj
    'Brasileiro',                  // nacionalidade
    'casado',                      // estado_civil
    'Engenheiro',                  // profissao
    '1985-03-15',                  // data_de_nascimento
    'São Paulo',                   // naturalidade
    'José Silva',                  // nome_do_pai
    'Maria Santos Silva',          // nome_da_mae
    '123456789',                   // rg
    'SSP',                         // orgao_emissor
    'Rua das Flores, 123, Apto 456', // endereco_completo
    'Vila Mariana',                // bairro
    'São Paulo',                   // cidade
    'SP',                          // uf
    '04010-050',                   // cep
    'joao.silva@email.com',        // email
    '11987654321',                 // telefone
    'Ana Silva Santos',            // nome_do_conjuge
    '2010-06-20',                  // data_do_casamento
    'comunhão parcial de bens'     // regime_de_bens
  );
  const clienteId = clienteResult.lastInsertRowid;
  console.log(`✅ Cliente criado com ID: ${clienteId}\n`);

  // 2. Inserir Terreno
  console.log('🏗️  Criando terreno...');
  const insertTerreno = db.prepare(`
    INSERT INTO terrenos (
      codigo, descricao, lote, quadra, area, logradouro, preco,
      condicoes_pagamento, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  
  const terrenoResult = insertTerreno.run(
    'TERRENO-001',                 // codigo
    'Terreno em excelente localização - Av. Paulista', // descricao
    '123',                         // lote
    '45',                          // quadra
    500.50,                        // area
    'Avenida Paulista',            // logradouro
    250000.00,                     // preco
    'À combinar',                  // condicoes_pagamento
    'disponivel'                   // status
  );
  const terrenoId = terrenoResult.lastInsertRowid;
  console.log(`✅ Terreno criado com ID: ${terrenoId}\n`);

  // 3. Inserir Contrato
  console.log('📋 Criando contrato...');
  const insertContrato = db.prepare(`
    INSERT INTO contratos (
      cliente_id, terreno_id, numero_contrato, data_assinatura,
      saldo_financiado, valor_parcela, corretor, taxa, valor_entrada,
      prazo, prazo_nominal, data_vencimento, primeira_parcela,
      saldo_devedor, valor_total, quantidade_parcelas, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  
  const contratoResult = insertContrato.run(
    clienteId,                     // cliente_id
    terrenoId,                     // terreno_id
    'CT-2026-001',                 // numero_contrato
    '2026-01-19',                  // data_assinatura
    200000.00,                     // saldo_financiado (valor_total - entrada)
    3333.33,                       // valor_parcela
    'Carlos Oliveira',             // corretor
    0.5,                           // taxa
    50000.00,                      // valor_entrada
    60,                            // prazo
    60,                            // prazo_nominal
    '2031-01-19',                  // data_vencimento
    3333.33,                       // primeira_parcela
    200000.00,                     // saldo_devedor (inicial = saldo_financiado)
    250000.00,                     // valor_total
    60,                            // quantidade_parcelas
    'ativo'                        // status
  );
  const contratoId = contratoResult.lastInsertRowid;
  console.log(`✅ Contrato criado com ID: ${contratoId}\n`);

  // Reabilitar verificação de chave estrangeira
  db.pragma('foreign_keys = ON');

  console.log('✨ Dados de teste inseridos com sucesso!\n');
  console.log('📊 RESUMO:');
  console.log(`   Cliente ID: ${clienteId} - João Silva Santos`);
  console.log(`   Terreno ID: ${terrenoId} - TERRENO-001`);
  console.log(`   Contrato ID: ${contratoId} - CT-2026-001`);
  console.log(`\n💡 Use esses IDs nos testes do Postman!`);

} catch (error) {
  console.error('❌ Erro ao inserir dados:', error.message);
} finally {
  db.close();
}
