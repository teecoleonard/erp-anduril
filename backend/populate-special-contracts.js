const Database = require('better-sqlite3');
const path = require('path');

const dbPath = path.join(__dirname, 'database.sqlite');
const db = new Database(dbPath);

// Funções para gerar CPF/CNPJ válidos
function gerarCPF() {
  const randomNumbers = Array.from({ length: 9 }, () => Math.floor(Math.random() * 10)).join('');
  let sum = 0;
  for (let i = 0; i < 9; i++) {
    sum += parseInt(randomNumbers[i]) * (10 - i);
  }
  let digit1 = 11 - (sum % 11);
  digit1 = digit1 === 10 || digit1 === 11 ? 0 : digit1;

  sum = 0;
  for (let i = 0; i < 9; i++) {
    sum += parseInt(randomNumbers[i]) * (11 - i);
  }
  sum += digit1 * 2;
  let digit2 = 11 - (sum % 11);
  digit2 = digit2 === 10 || digit2 === 11 ? 0 : digit2;

  return randomNumbers + digit1 + digit2;
}

function gerarCNPJ() {
  const firstPart = Array.from({ length: 8 }, () => Math.floor(Math.random() * 10)).join('');
  const secondPart = '0001';
  const cnpjBase = firstPart + secondPart;

  let sum = 0;
  const multiplier1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  for (let i = 0; i < 12; i++) {
    sum += parseInt(cnpjBase[i]) * multiplier1[i];
  }
  let digit1 = 11 - (sum % 11);
  digit1 = digit1 === 10 || digit1 === 11 ? 0 : digit1;

  sum = 0;
  const multiplier2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  for (let i = 0; i < 12; i++) {
    sum += parseInt(cnpjBase[i]) * multiplier2[i];
  }
  sum += digit1 * multiplier2[12];
  let digit2 = 11 - (sum % 11);
  digit2 = digit2 === 10 || digit2 === 11 ? 0 : digit2;

  return cnpjBase + digit1 + digit2;
}

console.log('🔄 Populando dados com contratos especiais...\n');

// Clientes com contrato especial
const clientes = [
  {
    nome: 'João Silva Especial',
    cpf: gerarCPF(),
    nacionalidade: 'Brasileira',
    estado_civil: 'casado',
    profissao: 'Empresário',
    data_nascimento: '1975-03-20',
    naturalidade: 'São Paulo',
    pai: 'Carlos Silva',
    mae: 'Marta Silva',
    rg: '111111111',
    orgao_emissor: 'SSP-SP',
    endereco: 'Av. Paulista, 1000, Apto 501',
    bairro: 'Bela Vista',
    cidade: 'São Paulo',
    uf: 'SP',
    cep: '01311-100',
    email: 'joao.especial@email.com',
    telefone: '11987654321'
  },
  {
    nome: 'Empresa Premium LTDA',
    cpf: gerarCNPJ(),
    nacionalidade: 'Brasileira',
    estado_civil: 'solteiro',
    profissao: 'Consultoria',
    data_nascimento: '2015-06-10',
    naturalidade: 'Rio de Janeiro',
    pai: 'Não aplicável',
    mae: 'Não aplicável',
    rg: '222222222',
    orgao_emissor: 'JUCERJA',
    endereco: 'Rua Marquês de São Vicente, 500',
    bairro: 'Gávea',
    cidade: 'Rio de Janeiro',
    uf: 'RJ',
    cep: '22451-040',
    email: 'premium@empresa.com.br',
    telefone: '21999999999'
  },
  {
    nome: 'Maria Premium Santos',
    cpf: gerarCPF(),
    nacionalidade: 'Brasileira',
    estado_civil: 'divorciado',
    profissao: 'Diretora',
    data_nascimento: '1988-11-15',
    naturalidade: 'Brasília',
    pai: 'José Santos',
    mae: 'Ana Santos',
    rg: '333333333',
    orgao_emissor: 'SSP-DF',
    endereco: 'SHN Quadra 3, Bloco B, Apto 402',
    bairro: 'Asa Norte',
    cidade: 'Brasília',
    uf: 'DF',
    cep: '70712-900',
    email: 'maria.premium@email.com',
    telefone: '61987654321'
  }
];

const terrenos = [
  { codigo: 'TERRENO-ESP-101', descricao: 'Lote premium zona sul', preco: 1200000 },
  { codigo: 'TERRENO-ESP-102', descricao: 'Terreno comercial centro', preco: 850000 },
  { codigo: 'TERRENO-ESP-103', descricao: 'Área residencial com garagem', preco: 650000 },
];

const contratos = [
  {
    cliente_idx: 0,
    terreno_idx: 0,
    numero: 'CT-2026-ESP-001',
    data_assinatura: '2026-01-19',
    data_vencimento: '2031-01-19',
    valor_total: 1200000,
    valor_entrada: 600000,
    quantidade_parcelas: 60,
    contrato_especial: true
  },
  {
    cliente_idx: 1,
    terreno_idx: 1,
    numero: 'CT-2026-ESP-002',
    data_assinatura: '2026-01-18',
    data_vencimento: '2029-01-18',
    valor_total: 850000,
    valor_entrada: 425000,
    quantidade_parcelas: 36,
    contrato_especial: true
  },
  {
    cliente_idx: 2,
    terreno_idx: 2,
    numero: 'CT-2026-NORMAL-001',
    data_assinatura: '2026-01-17',
    data_vencimento: '2028-01-17',
    valor_total: 650000,
    valor_entrada: 130000,
    quantidade_parcelas: 24,
    contrato_especial: false
  }
];

console.log('📝 Criando clientes especiais...');
const clienteIds = [];
const insertCliente = db.prepare(`
  INSERT INTO cadastro_contratual (
    nome_completo, nacionalidade, estado_civil, profissao, data_de_nascimento,
    naturalidade, nome_do_pai, nome_da_mae, rg, orgao_emissor, cpf_cnpj,
    endereco_completo, bairro, cidade, uf, cep, email, telefone
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`);

clientes.forEach((cliente, idx) => {
  const result = insertCliente.run(
    cliente.nome,
    cliente.nacionalidade,
    cliente.estado_civil,
    cliente.profissao,
    cliente.data_nascimento,
    cliente.naturalidade,
    cliente.pai,
    cliente.mae,
    cliente.rg,
    cliente.orgao_emissor,
    cliente.cpf,
    cliente.endereco,
    cliente.bairro,
    cliente.cidade,
    cliente.uf,
    cliente.cep,
    cliente.email,
    cliente.telefone
  );
  clienteIds.push(result.lastInsertRowid);
  console.log(`  ✅ Cliente ${idx + 1}: ${cliente.nome} (ID: ${result.lastInsertRowid})`);
});

console.log('\n🏗️  Criando terrenos especiais...');
const terrenoIds = [];
const insertTerreno = db.prepare(`
  INSERT INTO terrenos (codigo, descricao, preco, status)
  VALUES (?, ?, ?, 'disponivel')
`);

terrenos.forEach((terreno, idx) => {
  const result = insertTerreno.run(
    terreno.codigo,
    terreno.descricao,
    terreno.preco
  );
  terrenoIds.push(result.lastInsertRowid);
  console.log(`  ✅ Terreno ${idx + 1}: ${terreno.codigo} (ID: ${result.lastInsertRowid}) - R$ ${terreno.preco.toLocaleString('pt-BR')}`);
});

console.log('\n📋 Criando contratos (incluindo especiais)...');
const insertContrato = db.prepare(`
  INSERT INTO contratos (
    cliente_id, terreno_id, numero_contrato, data_assinatura,
    saldo_financiado, valor_parcela, corretor, taxa, valor_entrada,
    prazo, prazo_nominal, data_vencimento, primeira_parcela,
    saldo_devedor, valor_total, quantidade_parcelas, contrato_especial, status
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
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
    contrato.contrato_especial ? 1 : 0,
    'ativo'
  );

  const tipoContrato = contrato.contrato_especial ? '🔒 ESPECIAL' : '📄 Normal';
  console.log(`  ✅ ${tipoContrato} ${idx + 1}: ${contrato.numero} (ID: ${result.lastInsertRowid})`);

  // Atualizar terreno para VENDIDO
  db.prepare('UPDATE terrenos SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
    .run('vendido', terrenoId);
});

console.log('\n✨ Dados especiais inseridos com sucesso!\n');

console.log('📊 RESUMO:');
console.log(`   Clientes criados: ${clientes.length}`);
console.log(`   Terrenos criados: ${terrenos.length}`);
console.log(`   Contratos criados: ${contratos.length}`);
console.log(`   - Contratos Especiais: ${contratos.filter(c => c.contrato_especial).length}`);
console.log(`   - Contratos Normais: ${contratos.filter(c => !c.contrato_especial).length}`);

console.log('\n🔒 CONTRATOS ESPECIAIS (sem reajuste automático):');
contratos.filter(c => c.contrato_especial).forEach((c, idx) => {
  console.log(`   ${idx + 1}. ${c.numero} - ${c.quantidade_parcelas} parcelas`);
});

console.log('\n📄 CONTRATOS NORMAIS (com reajuste permitido):');
contratos.filter(c => !c.contrato_especial).forEach((c, idx) => {
  console.log(`   ${idx + 1}. ${c.numero} - ${c.quantidade_parcelas} parcelas`);
});

db.close();
console.log('\n✅ Banco de dados atualizado!');
