const Database = require('better-sqlite3');
const db = new Database('./database.sqlite');

console.log('🔄 Populando dados adicionais de teste...\n');

// Função para gerar CPF válido
function gerarCPF() {
  let n = Math.floor(Math.random() * 90000000) + 10000000;
  let n1 = Math.floor(n / 10000000);
  let n2 = Math.floor((n % 10000000) / 1000000);
  let n3 = Math.floor((n % 1000000) / 100000);
  let n4 = Math.floor((n % 100000) / 10000);
  let n5 = Math.floor((n % 10000) / 1000);
  let n6 = Math.floor((n % 1000) / 100);
  let n7 = Math.floor((n % 100) / 10);
  let n8 = n % 10;

  let d1 = n1 * 10 + n2 * 9 + n3 * 8 + n4 * 7 + n5 * 6 + n6 * 5 + n7 * 4 + n8 * 3;
  d1 = 11 - (d1 % 11);
  d1 = d1 >= 10 ? 0 : d1;

  let d2 = n1 * 11 + n2 * 10 + n3 * 9 + n4 * 8 + n5 * 7 + n6 * 6 + n7 * 5 + n8 * 4 + d1 * 3;
  d2 = 11 - (d2 % 11);
  d2 = d2 >= 10 ? 0 : d2;

  return `${n1}${n2}${n3}${n4}${n5}${n6}${n7}${n8}${d1}${d2}`;
}

// Função para gerar CNPJ válido
function gerarCNPJ() {
  let n = Math.floor(Math.random() * 900000000) + 100000000;
  let n1 = Math.floor(n / 100000000);
  let n2 = Math.floor((n % 100000000) / 10000000);
  let n3 = Math.floor((n % 10000000) / 1000000);
  let n4 = Math.floor((n % 1000000) / 100000);
  let n5 = Math.floor((n % 100000) / 10000);
  let n6 = Math.floor((n % 10000) / 1000);
  let n7 = Math.floor((n % 1000) / 100);
  let n8 = Math.floor((n % 100) / 10);
  let n9 = n % 10;

  let d1 = n1 * 5 + n2 * 4 + n3 * 3 + n4 * 2 + n5 * 9 + n6 * 8 + n7 * 7 + n8 * 6 + n9 * 5;
  d1 = 11 - (d1 % 11);
  d1 = d1 >= 10 ? 0 : d1;

  let d2 = n1 * 6 + n2 * 5 + n3 * 4 + n4 * 3 + n5 * 2 + n6 * 9 + n7 * 8 + n8 * 7 + n9 * 6 + d1 * 5;
  d2 = 11 - (d2 % 11);
  d2 = d2 >= 10 ? 0 : d2;

  return `${n1}${n2}${n3}${n4}${n5}${n6}${n7}${n8}${n9}${d1}${d2}`;
}

db.pragma('foreign_keys = OFF');

try {
  // Dados de clientes
  const clientes = [
    {
      nome: 'Maria Oliveira Costa',
      cpf: gerarCPF(),
      nacionalidade: 'Brasileira',
      estado_civil: 'solteiro',
      profissao: 'Médica',
      data_nascimento: '1990-05-12',
      naturalidade: 'Rio de Janeiro',
      pai: 'Carlos Oliveira',
      mae: 'Fernanda Costa',
      rg: '987654321',
      orgao_emissor: 'SSP-RJ',
      endereco: 'Rua Ataulfo de Paiva, 200, Apto 1001',
      bairro: 'Leblon',
      cidade: 'Rio de Janeiro',
      uf: 'RJ',
      cep: '22430-020',
      email: 'maria.oliveira@email.com',
      telefone: '21987654321'
    },
    {
      nome: 'Pedro Henrique Silva',
      cpf: gerarCPF(),
      nacionalidade: 'Brasileiro',
      estado_civil: 'casado',
      profissao: 'Empresário',
      data_nascimento: '1982-08-25',
      naturalidade: 'Belo Horizonte',
      pai: 'Roberto Silva',
      mae: 'Alzira Silva',
      rg: '456789123',
      orgao_emissor: 'SSP-MG',
      endereco: 'Avenida Getúlio Vargas, 1500, Apto 2501',
      bairro: 'Funcionários',
      cidade: 'Belo Horizonte',
      uf: 'MG',
      cep: '30130-100',
      email: 'pedro.silva@email.com',
      telefone: '31987654321'
    },
    {
      nome: 'Empresa XYZ LTDA',
      cpf: gerarCNPJ(),
      nacionalidade: 'Brasileira',
      estado_civil: 'solteiro',
      profissao: 'Comércio',
      data_nascimento: '2010-03-15',
      naturalidade: 'São Paulo',
      pai: 'Não aplicável',
      mae: 'Não aplicável',
      rg: '111222333',
      orgao_emissor: 'JUCESC',
      endereco: 'Rua Fradique Coutinho, 300',
      bairro: 'Pinheiros',
      cidade: 'São Paulo',
      uf: 'SP',
      cep: '05416-000',
      email: 'contato@empresaxyz.com.br',
      telefone: '11996543210'
    },
    {
      nome: 'Ana Paula Ferreira',
      cpf: gerarCPF(),
      nacionalidade: 'Brasileira',
      estado_civil: 'viuvo',
      profissao: 'Aposentada',
      data_nascimento: '1960-12-03',
      naturalidade: 'Curitiba',
      pai: 'José Ferreira',
      mae: 'Josefa Mendes',
      rg: '654321987',
      orgao_emissor: 'SSP-PR',
      endereco: 'Rua Brasílio Itiberê, 800, Sala 301',
      bairro: 'Centro',
      cidade: 'Curitiba',
      uf: 'PR',
      cep: '80010-040',
      email: 'ana.paula@email.com',
      telefone: '41987654321'
    },
    {
      nome: 'Gustavo Rafael Teixeira',
      cpf: gerarCPF(),
      nacionalidade: 'Brasileiro',
      estado_civil: 'solteiro',
      profissao: 'Advogado',
      data_nascimento: '1995-07-18',
      naturalidade: 'Salvador',
      pai: 'Paulo Teixeira',
      mae: 'Camila Rafael',
      rg: '789456123',
      orgao_emissor: 'SSP-BA',
      endereco: 'Avenida Tancredo Neves, 2500, Apto 501',
      bairro: 'Caminho das Árvores',
      cidade: 'Salvador',
      uf: 'BA',
      cep: '41820-021',
      email: 'gustavo.teixeira@email.com',
      telefone: '71987654321'
    }
  ];

  console.log('📝 Criando clientes...');
  const insertCliente = db.prepare(`
    INSERT INTO cadastro_contratual (
      nome_completo, cpf_cnpj, nacionalidade, estado_civil, profissao,
      data_de_nascimento, naturalidade, nome_do_pai, nome_da_mae, rg,
      orgao_emissor, endereco_completo, bairro, cidade, uf, cep,
      email, telefone, nome_do_conjuge, data_do_casamento, regime_de_bens
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const clienteIds = [];
  clientes.forEach((cliente, idx) => {
    const result = insertCliente.run(
      cliente.nome,
      cliente.cpf,
      cliente.nacionalidade,
      cliente.estado_civil,
      cliente.profissao,
      cliente.data_nascimento,
      cliente.naturalidade,
      cliente.pai,
      cliente.mae,
      cliente.rg,
      cliente.orgao_emissor,
      cliente.endereco,
      cliente.bairro,
      cliente.cidade,
      cliente.uf,
      cliente.cep,
      cliente.email,
      cliente.telefone,
      null,
      null,
      null
    );
    clienteIds.push(result.lastInsertRowid);
    console.log(`  ✅ Cliente ${idx + 1}: ${cliente.nome} (ID: ${result.lastInsertRowid})`);
  });
  console.log();

  // Dados de terrenos
  const terrenos = [
    {
      codigo: 'TERRENO-002',
      descricao: 'Terreno na Av. Paulista - Excelente localização',
      lote: '456',
      quadra: '78',
      area: 750.75,
      logradouro: 'Avenida Paulista',
      preco: 450000.00,
      condicoes: '50% entrada + 12x'
    },
    {
      codigo: 'TERRENO-003',
      descricao: 'Terreno em Pinheiros - Próximo a metrô',
      lote: '789',
      quadra: '102',
      area: 600.50,
      logradouro: 'Rua Fradique Coutinho',
      preco: 350000.00,
      condicoes: '30% entrada + 24x'
    },
    {
      codigo: 'TERRENO-004',
      descricao: 'Terreno em Vila Mariana - Condomínio fechado',
      lote: '234',
      quadra: '45',
      area: 900.00,
      logradouro: 'Avenida Brasil',
      preco: 550000.00,
      condicoes: '60% entrada + 06x'
    },
    {
      codigo: 'TERRENO-005',
      descricao: 'Terreno em Jardins - Esquina valorizada',
      lote: '567',
      quadra: '56',
      area: 1200.00,
      logradouro: 'Rua Alameda Santos',
      preco: 750000.00,
      condicoes: 'A combinar'
    },
    {
      codigo: 'TERRENO-006',
      descricao: 'Terreno em Consolação - Próximo a comércios',
      lote: '890',
      quadra: '120',
      area: 400.00,
      logradouro: 'Rua Augusta',
      preco: 280000.00,
      condicoes: '40% entrada + 18x'
    }
  ];

  console.log('🏗️  Criando terrenos...');
  const insertTerreno = db.prepare(`
    INSERT INTO terrenos (
      codigo, descricao, lote, quadra, area, logradouro, preco,
      condicoes_pagamento, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const terrenoIds = [];
  terrenos.forEach((terreno, idx) => {
    const result = insertTerreno.run(
      terreno.codigo,
      terreno.descricao,
      terreno.lote,
      terreno.quadra,
      terreno.area,
      terreno.logradouro,
      terreno.preco,
      terreno.condicoes,
      'disponivel'
    );
    terrenoIds.push(result.lastInsertRowid);
    console.log(`  ✅ Terreno ${idx + 1}: ${terreno.codigo} (ID: ${result.lastInsertRowid}) - R$ ${terreno.preco.toFixed(2)}`);
  });
  console.log();

  // Dados de contratos
  const contratos = [
    {
      cliente_idx: 1,
      terreno_idx: 1,
      numero: 'CT-2026-002',
      data_assinatura: '2026-01-19',
      data_vencimento: '2028-01-19',
      valor_total: 450000,
      valor_entrada: 225000,
      quantidade_parcelas: 24
    },
    {
      cliente_idx: 2,
      terreno_idx: 2,
      numero: 'CT-2026-003',
      data_assinatura: '2026-01-15',
      data_vencimento: '2028-01-15',
      valor_total: 350000,
      valor_entrada: 105000,
      quantidade_parcelas: 24
    },
    {
      cliente_idx: 3,
      terreno_idx: 3,
      numero: 'CT-2026-004',
      data_assinatura: '2026-01-10',
      data_vencimento: '2027-01-10',
      valor_total: 550000,
      valor_entrada: 330000,
      quantidade_parcelas: 12
    }
  ];

  console.log('📋 Criando contratos...');
  const insertContrato = db.prepare(`
    INSERT INTO contratos (
      cliente_id, terreno_id, numero_contrato, data_assinatura,
      saldo_financiado, valor_parcela, corretor, taxa, valor_entrada,
      prazo, prazo_nominal, data_vencimento, primeira_parcela,
      saldo_devedor, valor_total, quantidade_parcelas, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  contratos.forEach((contrato, idx) => {
    const clienteId = clienteIds[contrato.cliente_idx];
    const terrenoId = terrenoIds[contrato.terreno_idx];
    const saldoFinanciado = contrato.valor_total - contrato.valor_entrada;
    const valorParcela = saldoFinanciado / contrato.quantidade_parcelas;

    const result = insertContrato.run(
      clienteId,
      terrenoId,
      contrato.numero,
      contrato.data_assinatura,
      saldoFinanciado,
      Math.round(valorParcela * 100) / 100,
      'Sistema',
      0.5,
      contrato.valor_entrada,
      contrato.quantidade_parcelas,
      contrato.quantidade_parcelas,
      contrato.data_vencimento,
      Math.round(valorParcela * 100) / 100,
      saldoFinanciado,
      contrato.valor_total,
      contrato.quantidade_parcelas,
      'ativo'
    );
    console.log(`  ✅ Contrato ${idx + 1}: ${contrato.numero} (ID: ${result.lastInsertRowid})`);
  });
  console.log();

  db.pragma('foreign_keys = ON');

  console.log('✨ Dados adicionais inseridos com sucesso!\n');
  console.log('📊 RESUMO:');
  console.log(`   Clientes criados: ${clientes.length}`);
  console.log(`   Terrenos criados: ${terrenos.length}`);
  console.log(`   Contratos criados: ${contratos.length}`);
  console.log('\n📋 IDs de Clientes:');
  clienteIds.forEach((id, idx) => {
    console.log(`   ${idx + 1}. ID: ${id}`);
  });
  console.log('\n🏗️  IDs de Terrenos:');
  terrenoIds.forEach((id, idx) => {
    console.log(`   ${idx + 1}. ID: ${id}`);
  });

} catch (error) {
  console.error('❌ Erro ao inserir dados:', error.message);
  console.error(error.stack);
} finally {
  db.close();
}
