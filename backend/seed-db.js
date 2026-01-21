const Database = require('better-sqlite3');
const db = new Database('./database.sqlite');

console.log('🔄 Inserindo dados de teste...\n');

// Desabilitar verificação de chave estrangeira temporariamente
db.pragma('foreign_keys = OFF');

try {
  // ================================================
  // 1. INSERIR CLIENTES
  // ================================================
  console.log('📝 Criando clientes...');
  const insertCliente = db.prepare(`
    INSERT INTO cadastro_contratual (
      nome_completo, cpf_cnpj, nacionalidade, estado_civil, profissao,
      data_de_nascimento, naturalidade, nome_do_pai, nome_da_mae, rg,
      orgao_emissor, endereco_completo, bairro, cidade, uf, cep,
      email, telefone, nome_do_conjuge, data_do_casamento, regime_de_bens
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  
  const clientes = [
    ['João Silva Santos', '11144477735', 'Brasileiro', 'casado', 'Engenheiro', '1985-03-15', 'São Paulo', 'José Silva', 'Maria Santos Silva', '123456789', 'SSP', 'Rua das Flores, 123, Apto 456', 'Vila Mariana', 'São Paulo', 'SP', '04010-050', 'joao.silva@email.com', '11987654321', 'Ana Silva Santos', '2010-06-20', 'comunhão parcial de bens'],
    ['Maria Oliveira Costa', '22283234505', 'Brasileira', 'solteiro', 'Médica', '1990-07-22', 'Belo Horizonte', 'Carlos Oliveira', 'Rosa Costa Oliveira', '987654321', 'SSP', 'Avenida Getúlio Vargas, 500', 'Funcionários', 'Belo Horizonte', 'MG', '30140-071', 'maria.oliveira@email.com', '31988765432', null, null, null],
    ['Pedro Santos Ferreira', '33377156500', 'Brasileiro', 'casado', 'Advogado', '1980-11-30', 'Rio de Janeiro', 'Antonio Ferreira', 'Lucia Santos Ferreira', '111222333', 'SSP', 'Rua das Acácias, 789', 'Botafogo', 'Rio de Janeiro', 'RJ', '22251-020', 'pedro.ferreira@email.com', '21987654321', 'Juliana Ferreira', '2008-09-10', 'separação total de bens'],
    ['Ana Carolina Lima', '44483648000', 'Brasileira', 'divorciado', 'Arquiteta', '1988-05-18', 'Curitiba', 'Francisco Lima', 'Margarida Silva Lima', '555666777', 'SSP', 'Rua XV de Novembro, 1200', 'Centro', 'Curitiba', 'PR', '80015-100', 'ana.lima@email.com', '41987654321', null, null, null],
    ['Carlos Mendes Ribeiro', '55590754000', 'Brasileiro', 'casado', 'Empresário', '1982-09-05', 'Salvador', 'Roberto Ribeiro', 'Teresa Mendes Ribeiro', '999888777', 'SSP', 'Avenida Oceânica, 2000', 'Barra', 'Salvador', 'BA', '42000-000', 'carlos.ribeiro@email.com', '71987654321', 'Fernanda Ribeiro', '2012-03-15', 'comunhão parcial de bens'],
  ];

  const clienteIds = [];
  clientes.forEach((cliente, index) => {
    const result = insertCliente.run(...cliente);
    clienteIds.push(result.lastInsertRowid);
    console.log(`   ✅ Cliente ${index + 1}: ${cliente[0]} (ID: ${result.lastInsertRowid})`);
  });
  console.log();

  // ================================================
  // 2. INSERIR TERRENOS
  // ================================================
  console.log('🏗️  Criando terrenos...');
  const insertTerreno = db.prepare(`
    INSERT INTO terrenos (
      matricula, descricao, lote, quadra, area, logradouro, preco,
      condicoes_pagamento, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  
  const terrenos = [
    ['MAT-001-2026', 'Terreno em excelente localização - Av. Paulista', '123', '45', 500.50, 'Avenida Paulista', 250000.00, 'À combinar', 'disponivel'],
    ['MAT-002-2026', 'Terreno na zona sul - próximo ao metrô', '456', '78', 350.00, 'Rua Oscar Freire', 180000.00, 'Financiado', 'disponivel'],
    ['MAT-003-2026', 'Terreno com garagem - bom acabamento', '789', '101', 280.00, 'Rua Augusta', 150000.00, 'À vista', 'disponivel'],
    ['MAT-004-2026', 'Terreno amplo - área comercial', '234', '56', 800.00, 'Av. Brasil', 400000.00, 'A negociar', 'disponivel'],
    ['MAT-005-2026', 'Terreno de esquina - grande potencial', '567', '89', 450.00, 'Rua Bandeira', 220000.00, 'Financiado', 'disponivel'],
  ];

  const terrenoIds = [];
  terrenos.forEach((terreno, index) => {
    const result = insertTerreno.run(...terreno);
    terrenoIds.push(result.lastInsertRowid);
    console.log(`   ✅ Terreno ${index + 1}: ${terreno[0]} (ID: ${result.lastInsertRowid}) - ${terreno[4]}m² - R$ ${terreno[6].toLocaleString('pt-BR')}`);
  });
  console.log();

  // ================================================
  // 3. INSERIR CONTRATOS E ATUALIZAR STATUS TERRENOS
  // ================================================
  console.log('📋 Criando contratos e vinculando terrenos...');
  const insertContrato = db.prepare(`
    INSERT INTO contratos (
      cliente_id, terreno_id, numero_contrato, data_assinatura,
      saldo_financiado, valor_parcela, corretor, taxa, valor_entrada,
      prazo, prazo_nominal, data_vencimento, primeira_parcela,
      saldo_devedor, valor_total, quantidade_parcelas, dia_do_vencimento, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const updateTerreno = db.prepare(`
    UPDATE terrenos SET status = 'vendido', updated_at = CURRENT_TIMESTAMP WHERE id = ?
  `);
  
  const contratos = [
    {
      clienteIdx: 0,
      terrenoIdx: 0,
      numero: 'CT-2026-001',
      data: '2026-01-15',
      saldoFinanciado: 200000.00,
      valorParcela: 3333.33,
      corretor: 'Carlos Oliveira',
      taxa: 0.5,
      valorEntrada: 50000.00,
      prazo: 60,
      dataVencimento: '2031-01-15',
      primeiraParcela: 3333.33,
      valorTotal: 250000.00,
      qtdParcelas: 60,
      diaVencimento: 15,
    },
    {
      clienteIdx: 1,
      terrenoIdx: 1,
      numero: 'CT-2026-002',
      data: '2026-01-16',
      saldoFinanciado: 140000.00,
      valorParcela: 2333.33,
      corretor: 'Marina Santos',
      taxa: 0.75,
      valorEntrada: 40000.00,
      prazo: 60,
      dataVencimento: '2031-01-16',
      primeiraParcela: 2333.33,
      valorTotal: 180000.00,
      qtdParcelas: 60,
      diaVencimento: 20,
    },
    {
      clienteIdx: 2,
      terrenoIdx: 2,
      numero: 'CT-2026-003',
      data: '2026-01-17',
      saldoFinanciado: 120000.00,
      valorParcela: 2000.00,
      corretor: 'Roberto Costa',
      taxa: 0.6,
      valorEntrada: 30000.00,
      prazo: 60,
      dataVencimento: '2031-01-17',
      primeiraParcela: 2000.00,
      valorTotal: 150000.00,
      qtdParcelas: 60,
      diaVencimento: 10,
    },
    {
      clienteIdx: 3,
      terrenoIdx: 3,
      numero: 'CT-2026-004',
      data: '2026-01-18',
      saldoFinanciado: 320000.00,
      valorParcela: 5333.33,
      corretor: 'Fernanda Lima',
      taxa: 0.8,
      valorEntrada: 80000.00,
      prazo: 60,
      dataVencimento: '2031-01-18',
      primeiraParcela: 5333.33,
      valorTotal: 400000.00,
      qtdParcelas: 60,
      diaVencimento: 25,
    },
    {
      clienteIdx: 4,
      terrenoIdx: 4,
      numero: 'CT-2026-005',
      data: '2026-01-19',
      saldoFinanciado: 176000.00,
      valorParcela: 2933.33,
      corretor: 'Paulo Mendes',
      taxa: 0.7,
      valorEntrada: 44000.00,
      prazo: 60,
      dataVencimento: '2031-01-19',
      primeiraParcela: 2933.33,
      valorTotal: 220000.00,
      qtdParcelas: 60,
      diaVencimento: 5,
    },
  ];

  const contratoIds = [];
  contratos.forEach((contrato, index) => {
    const clienteId = clienteIds[contrato.clienteIdx];
    const terrenoId = terrenoIds[contrato.terrenoIdx];
    
    // Inserir contrato
    const result = insertContrato.run(
      clienteId,
      terrenoId,
      contrato.numero,
      contrato.data,
      contrato.saldoFinanciado,
      contrato.valorParcela,
      contrato.corretor,
      contrato.taxa,
      contrato.valorEntrada,
      contrato.prazo,
      contrato.qtdParcelas,
      contrato.dataVencimento,
      contrato.primeiraParcela,
      contrato.saldoFinanciado,
      contrato.valorTotal,
      contrato.qtdParcelas,
      contrato.diaVencimento,
      'ativo'
    );
    contratoIds.push(result.lastInsertRowid);

    // Atualizar status do terreno para vendido
    updateTerreno.run(terrenoId);

    console.log(`   ✅ Contrato ${index + 1}: ${contrato.numero} (ID: ${result.lastInsertRowid})`);
    console.log(`      Cliente: ${clientes[contrato.clienteIdx][0]} (ID: ${clienteId})`);
    console.log(`      Terreno: ${terrenos[contrato.terrenoIdx][0]} (ID: ${terrenoId}) → Status: VENDIDO`);
    console.log(`      Valor Total: R$ ${contrato.valorTotal.toLocaleString('pt-BR')}`);
    console.log(`      Dia de Vencimento: ${contrato.diaVencimento}\n`);
  });

  // Reabilitar verificação de chave estrangeira
  db.pragma('foreign_keys = ON');

  console.log('✨ Dados de teste inseridos com sucesso!\n');
  console.log('📊 RESUMO:');
  console.log(`   ✅ Total de Clientes: ${clienteIds.length}`);
  console.log(`   ✅ Total de Terrenos: ${terrenoIds.length} (${contratos.length} vendidos)`);
  console.log(`   ✅ Total de Contratos: ${contratoIds.length}`);
  console.log(`\n💡 Todos os terrenos foram vinculados aos contratos e seu status foi atualizado para VENDIDO!`);

} catch (error) {
  console.error('❌ Erro ao inserir dados:', error.message);
  console.error(error);
} finally {
  db.close();
}
