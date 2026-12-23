import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import Database from 'better-sqlite3';
import { ContratosService } from './contratos.service';
import { DatabaseService } from '../database/database.service';
import { CadastroContratualService } from '../clientes/cadastro-contratual.service';
import { TerrenosService } from '../terrenos/terrenos.service';
import { StatusContrato } from './dto/create-contrato.dto';

// ─── Helpers ─────────────────────────────────────────────────────────────────

function createInMemoryDb(): Database.Database {
  const db = new Database(':memory:');

  db.exec(`
    CREATE TABLE cadastro_contratual (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nome_completo TEXT NOT NULL,
      cpf_cnpj TEXT NOT NULL UNIQUE,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE terrenos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      matricula TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'disponivel',
      quadra TEXT,
      lote TEXT,
      area REAL,
      preco REAL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE contratos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      cliente_id INTEGER NOT NULL,
      terreno_id INTEGER NOT NULL,
      numero_contrato TEXT NOT NULL UNIQUE,
      data_assinatura TEXT NOT NULL,
      valor_total REAL NOT NULL,
      valor_entrada REAL DEFAULT 0,
      saldo_financiado REAL NOT NULL,
      valor_parcela REAL NOT NULL,
      primeira_parcela REAL,
      taxa REAL DEFAULT 0,
      corretor TEXT,
      quantidade_parcelas INTEGER NOT NULL DEFAULT 0,
      saldo_devedor REAL NOT NULL,
      indice_de_reajuste REAL,
      data_do_ultimo_reajuste TEXT,
      data_vencimento TEXT,
      data_inicio_pagamento TEXT,
      mes_inicio_pagamento INTEGER,
      ano_inicio_pagamento INTEGER,
      dia_do_vencimento INTEGER DEFAULT 1,
      contrato_especial INTEGER DEFAULT 0,
      é_contrato_antigo INTEGER DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'ativo',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE boletos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      contrato_id INTEGER NOT NULL,
      cliente_id INTEGER NOT NULL,
      cadastro_simplificado_id INTEGER,
      numero_boleto TEXT NOT NULL,
      parcela INTEGER NOT NULL,
      nosso_numero TEXT,
      valor_parcela REAL NOT NULL,
      valor_pago REAL,
      data_vencimento TEXT NOT NULL,
      data_pagamento TEXT,
      status TEXT NOT NULL DEFAULT 'aberto',
      codigo_barras TEXT,
      linha_digitavel TEXT,
      observacoes TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
  `);

  return db;
}

function seedCliente(db: Database.Database, override: Partial<any> = {}) {
  const result = db
    .prepare(`INSERT INTO cadastro_contratual (nome_completo, cpf_cnpj) VALUES (?, ?)`)
    .run(override.nome_completo ?? 'João Teste', override.cpf_cnpj ?? '11144477735');
  return result.lastInsertRowid as number;
}

function seedTerreno(db: Database.Database, status = 'disponivel') {
  const result = db.prepare(`INSERT INTO terrenos (matricula, status, area, preco) VALUES (?, ?, ?, ?)`).run('MAT-001', status, 200, 50000);
  return result.lastInsertRowid as number;
}

/** Returns a date string N years in the future (YYYY-MM-DD) */
function futureDate(years = 2): string {
  const d = new Date();
  d.setFullYear(d.getFullYear() + years);
  return d.toISOString().split('T')[0];
}

function buildCreateDto(override: Partial<any> = {}) {
  // Default data_assinatura is 1 year in the future so status stays ATIVO
  // (atualizarStatusPorDataVencimento checks data_vencimento = assinatura + 1 year)
  return {
    cliente_id: override.cliente_id ?? 1,
    terreno_id: override.terreno_id ?? 1,
    numero_contrato: override.numero_contrato ?? 'CONT-001',
    data_assinatura: override.data_assinatura ?? futureDate(1),
    valor_total: override.valor_total ?? 60000,
    valor_entrada: override.valor_entrada ?? 10000,
    quantidade_parcelas: override.quantidade_parcelas ?? 12,
    taxa: override.taxa ?? 0,
    dia_do_vencimento: override.dia_do_vencimento ?? 15,
    ...override,
  };
}

// ─── Suite ────────────────────────────────────────────────────────────────────

describe('ContratosService', () => {
  let service: ContratosService;
  let db: Database.Database;
  let mockClienteService: jest.Mocked<CadastroContratualService>;
  let mockTerrenoService: jest.Mocked<TerrenosService>;

  beforeEach(async () => {
    db = createInMemoryDb();

    const mockDbService = { getDb: jest.fn().mockReturnValue(db) };

    // Mock minimal do CadastroContratualService (retorna cliente pelo id)
    mockClienteService = {
      findOne: jest.fn().mockImplementation(async (id: number) => {
        const row = db.prepare('SELECT * FROM cadastro_contratual WHERE id = ?').get(id) as any;
        if (!row) throw new NotFoundException(`Cliente ${id} não encontrado`);
        return row;
      }),
    } as any;

    // Mock minimal do TerrenosService
    mockTerrenoService = {
      findOne: jest.fn().mockImplementation(async (id: number) => {
        const row = db.prepare('SELECT * FROM terrenos WHERE id = ?').get(id) as any;
        if (!row) throw new NotFoundException(`Terreno ${id} não encontrado`);
        return row;
      }),
    } as any;

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ContratosService,
        { provide: DatabaseService, useValue: mockDbService },
        { provide: CadastroContratualService, useValue: mockClienteService },
        { provide: TerrenosService, useValue: mockTerrenoService },
      ],
    }).compile();

    service = module.get<ContratosService>(ContratosService);
  });

  afterEach(() => {
    db.close();
  });

  // ── create ────────────────────────────────────────────────────────────────

  describe('create', () => {
    it('deve criar contrato padrão e marcar terreno como VENDIDO', async () => {
      const clienteId = seedCliente(db);
      const terrenoId = seedTerreno(db, 'disponivel');

      const dto = buildCreateDto({
        cliente_id: clienteId,
        terreno_id: terrenoId,
      });
      const contrato = await service.create(dto);

      expect(contrato.id).toBeDefined();
      expect(contrato.status).toBe(StatusContrato.ATIVO);
      expect(contrato.saldo_financiado).toBe(50000); // 60000 - 10000
      expect(contrato.valor_parcela).toBeCloseTo(50000 / 12, 2);

      // Terreno deve ter sido marcado como VENDIDO
      const terreno = db.prepare('SELECT status FROM terrenos WHERE id = ?').get(terrenoId) as any;
      expect(terreno.status).toBe('vendido');
    });

    it('deve lançar BadRequestException se terreno não estiver disponível', async () => {
      const clienteId = seedCliente(db);
      const terrenoId = seedTerreno(db, 'vendido');

      const dto = buildCreateDto({
        cliente_id: clienteId,
        terreno_id: terrenoId,
      });
      await expect(service.create(dto)).rejects.toThrow(BadRequestException);
    });

    it('deve lançar ConflictException para número de contrato duplicado', async () => {
      const clienteId = seedCliente(db);
      const terrenoId1 = seedTerreno(db, 'disponivel');
      const terrenoId2 = seedTerreno(db, 'disponivel');

      const dto1 = buildCreateDto({
        cliente_id: clienteId,
        terreno_id: terrenoId1,
        numero_contrato: 'CONT-DUP',
      });
      await service.create(dto1);

      const dto2 = buildCreateDto({
        cliente_id: clienteId,
        terreno_id: terrenoId2,
        numero_contrato: 'CONT-DUP',
      });
      await expect(service.create(dto2)).rejects.toThrow(ConflictException);
    });

    it('deve lançar BadRequestException se valor_entrada >= valor_total', async () => {
      const clienteId = seedCliente(db);
      const terrenoId = seedTerreno(db, 'disponivel');

      const dto = buildCreateDto({
        cliente_id: clienteId,
        terreno_id: terrenoId,
        valor_total: 50000,
        valor_entrada: 50000, // igual ao total
      });
      await expect(service.create(dto)).rejects.toThrow(BadRequestException);
    });

    it('deve criar contrato pago à vista com status FINALIZADO e saldo_devedor 0', async () => {
      const clienteId = seedCliente(db);
      const terrenoId = seedTerreno(db, 'disponivel');

      const dto = buildCreateDto({
        cliente_id: clienteId,
        terreno_id: terrenoId,
        pago_a_vista: true,
        quantidade_parcelas: undefined,
        dia_do_vencimento: undefined,
      });
      const contrato = await service.create(dto);

      expect(contrato.status).toBe(StatusContrato.FINALIZADO);
      expect(contrato.saldo_devedor).toBe(0);
      expect(contrato.quantidade_parcelas).toBe(0);
    });

    it('deve criar contrato antigo com data_vencimento manual preservada', async () => {
      const clienteId = seedCliente(db);
      const terrenoId = seedTerreno(db, 'disponivel');

      const dataVencimento = '2027-12-31';
      const dto = buildCreateDto({
        cliente_id: clienteId,
        terreno_id: terrenoId,
        é_contrato_antigo: true,
        data_vencimento: dataVencimento,
      });
      const contrato = await service.create(dto);

      expect(contrato.data_vencimento).toBe(dataVencimento);
    });

    it('deve calcular data_vencimento dinamicamente para contrato novo', async () => {
      const clienteId = seedCliente(db);
      const terrenoId = seedTerreno(db, 'disponivel');

      // Use a far-future assinatura so the auto status update won't interfere
      const dataAssinatura = futureDate(3);
      const dto = buildCreateDto({
        cliente_id: clienteId,
        terreno_id: terrenoId,
        data_assinatura: dataAssinatura,
      });
      const contrato = await service.create(dto);

      const [anoAssinatura, mesAssinatura] = dataAssinatura.split('-').map(Number);
      const mesBaseZero = mesAssinatura - 1;
      const totalMeses = anoAssinatura * 12 + mesBaseZero + 11;
      const anoVencimento = Math.floor(totalMeses / 12);
      const mesVencimento = (totalMeses % 12) + 1;

      expect(contrato.data_vencimento).toBe(`${anoVencimento}-${String(mesVencimento).padStart(2, '0')}-15`);
    });

    it('deve lançar BadRequestException se dia_do_vencimento inválido (não pago à vista)', async () => {
      const clienteId = seedCliente(db);
      const terrenoId = seedTerreno(db, 'disponivel');

      const dto = buildCreateDto({
        cliente_id: clienteId,
        terreno_id: terrenoId,
        dia_do_vencimento: 32,
      });
      await expect(service.create(dto)).rejects.toThrow(BadRequestException);
    });
  });

  // ── calcularDataVencimentoDinamica (via create) ───────────────────────────

  describe('calcularDataVencimentoDinamica', () => {
    it('sem reajuste: vencimento = 12º mês contado a partir da assinatura', async () => {
      const clienteId = seedCliente(db);
      const terrenoId = seedTerreno(db, 'disponivel');

      // Use a far-future date so the auto-status won't change to VENCIDO
      const dataAssinatura = futureDate(3);
      const dto = buildCreateDto({
        cliente_id: clienteId,
        terreno_id: terrenoId,
        data_assinatura: dataAssinatura,
      });
      const contrato = await service.create(dto);

      const [anoAssinatura, mesAssinatura] = dataAssinatura.split('-').map(Number);
      const mesBaseZero = mesAssinatura - 1;
      const totalMeses = anoAssinatura * 12 + mesBaseZero + 11;
      const anoVencimento = Math.floor(totalMeses / 12);
      const mesVencimento = (totalMeses % 12) + 1;

      expect(contrato.data_vencimento).toBe(`${anoVencimento}-${String(mesVencimento).padStart(2, '0')}-15`);
    });

    it('usa mês/ano de carência como mês 1 do ciclo de 12 meses', async () => {
      const clienteId = seedCliente(db);
      const terrenoId = seedTerreno(db, 'disponivel');

      const dto = buildCreateDto({
        cliente_id: clienteId,
        terreno_id: terrenoId,
        data_assinatura: '2026-01-10',
        mes_inicio_pagamento: 4,
        ano_inicio_pagamento: 2026,
        dia_do_vencimento: 7,
      });
      const contrato = await service.create(dto);

      expect(contrato.mes_inicio_pagamento).toBe(4);
      expect(contrato.ano_inicio_pagamento).toBe(2026);
      expect(contrato.data_vencimento).toBe('2027-03-07');
    });

    it('ajusta dia_do_vencimento para o último dia do mês quando necessário', async () => {
      const clienteId = seedCliente(db);
      const terrenoId = seedTerreno(db, 'disponivel');

      const dto = buildCreateDto({
        cliente_id: clienteId,
        terreno_id: terrenoId,
        data_assinatura: '2026-01-10',
        mes_inicio_pagamento: 3,
        ano_inicio_pagamento: 2026,
        dia_do_vencimento: 31,
      });
      const contrato = await service.create(dto);

      expect(contrato.data_vencimento).toBe('2027-02-28');
    });
  });

  // ── recalcularSaldoDevedor ────────────────────────────────────────────────

  describe('recalcularSaldoDevedor', () => {
    // 62000 - 2000 = 60000 em 12 parcelas de 5000
    async function criarContrato() {
      const clienteId = seedCliente(db);
      const terrenoId = seedTerreno(db, 'disponivel');
      const contrato = await service.create(
        buildCreateDto({ cliente_id: clienteId, terreno_id: terrenoId, valor_total: 62000, valor_entrada: 2000, quantidade_parcelas: 12 }),
      );
      return { contrato, clienteId };
    }

    function inserirBoleto(contratoId: number, clienteId: number, parcela: number, valor: number, status: string, valorPago: number | null = null) {
      db.prepare(
        `INSERT INTO boletos (contrato_id, cliente_id, numero_boleto, parcela, valor_parcela, data_vencimento, status, valor_pago)
         VALUES (?, ?, ?, ?, ?, '2024-03-15', ?, ?)`,
      ).run(contratoId, clienteId, `BOL-${contratoId}-${parcela}-${status}`, parcela, valor, status, valorPago);
    }

    it('sem boletos: todas as parcelas pelo valor_parcela', async () => {
      const { contrato } = await criarContrato();
      expect(service.recalcularSaldoDevedor(contrato.id)).toBe(60000);
    });

    it('juros/multa pagos não abatem o saldo: parcela quitada sai inteira', async () => {
      const { contrato, clienteId } = await criarContrato();
      inserirBoleto(contrato.id, clienteId, 1, 5000, 'baixado', 5050);
      expect(service.recalcularSaldoDevedor(contrato.id)).toBe(55000);
    });

    it('pagamento parcial abate apenas o valor pago da parcela', async () => {
      const { contrato, clienteId } = await criarContrato();
      inserirBoleto(contrato.id, clienteId, 1, 5000, 'aberto_parcialmente', 2000);
      expect(service.recalcularSaldoDevedor(contrato.id)).toBe(58000);
    });

    it('considera o reajuste: boletos gerados pelo valor deles, restantes pelo valor_parcela atual', async () => {
      const { contrato, clienteId } = await criarContrato();
      inserirBoleto(contrato.id, clienteId, 1, 5000, 'liquidado', 5000);
      inserirBoleto(contrato.id, clienteId, 2, 5000, 'baixado', 5000);
      inserirBoleto(contrato.id, clienteId, 3, 5000, 'vencido');
      db.prepare('UPDATE contratos SET valor_parcela = 5500 WHERE id = ?').run(contrato.id);
      // parcela 3: 5000 + parcelas 4..12: 9 x 5500
      expect(service.recalcularSaldoDevedor(contrato.id)).toBe(54500);
    });

    it('boleto cancelado não conta: a parcela volta a valer o valor_parcela atual', async () => {
      const { contrato, clienteId } = await criarContrato();
      inserirBoleto(contrato.id, clienteId, 1, 4000, 'cancelado');
      expect(service.recalcularSaldoDevedor(contrato.id)).toBe(60000);
    });

    it('aplicarReajuste grava saldo com o novo valor_parcela', async () => {
      const { contrato, clienteId } = await criarContrato();
      inserirBoleto(contrato.id, clienteId, 1, 5000, 'baixado', 5000);
      const atualizado = await service.aplicarReajuste(contrato.id, { indice_de_reajuste: 10, data_do_reajuste: '2025-01-15' });
      // 11 parcelas restantes x 5500
      expect(atualizado.saldo_devedor).toBe(60500);
    });

    it('deve retornar 0 se não encontrar o contrato', () => {
      expect(service.recalcularSaldoDevedor(99999)).toBe(0);
    });
  });

  // ── aplicarReajuste ───────────────────────────────────────────────────────

  describe('aplicarReajuste', () => {
    it('deve aumentar valor_parcela pelo índice informado', async () => {
      const clienteId = seedCliente(db);
      const terrenoId = seedTerreno(db, 'disponivel');

      const dto = buildCreateDto({
        cliente_id: clienteId,
        terreno_id: terrenoId,
        valor_total: 60000,
        valor_entrada: 10000,
        quantidade_parcelas: 12,
      });
      const contrato = await service.create(dto);

      const valorAnterior = contrato.valor_parcela;
      const indice = 10; // 10%

      const contratoAtualizado = await service.aplicarReajuste(contrato.id, {
        indice_de_reajuste: indice,
        data_do_reajuste: '2025-01-15',
      });

      const esperado = Math.round(valorAnterior * 1.1 * 100) / 100;
      expect(contratoAtualizado.valor_parcela).toBeCloseTo(esperado, 2);
    });

    it('deve recalcular data_vencimento para contrato novo após reajuste', async () => {
      const clienteId = seedCliente(db);
      const terrenoId = seedTerreno(db, 'disponivel');

      // Far future so auto-status doesn't interfere
      const dataAssinatura = futureDate(3);
      const dto = buildCreateDto({
        cliente_id: clienteId,
        terreno_id: terrenoId,
        data_assinatura: dataAssinatura,
      });
      const contrato = await service.create(dto);

      const dataReajuste = futureDate(4);
      const contratoAtualizado = await service.aplicarReajuste(contrato.id, {
        indice_de_reajuste: 5,
        data_do_reajuste: dataReajuste,
      });

      // Nova data_vencimento = mês do reajuste + dia_do_vencimento + 1 ano
      expect(contratoAtualizado.data_vencimento).toBe(`${Number(dataReajuste.split('-')[0]) + 1}-${dataReajuste.split('-')[1]}-15`);
    });

    it('deve avançar data_vencimento de contrato antigo a cada reajuste anual', async () => {
      const clienteId = seedCliente(db);
      const terrenoId = seedTerreno(db, 'disponivel');

      const anoAtual = new Date().getFullYear();
      const contrato = await service.create(
        buildCreateDto({
          cliente_id: clienteId,
          terreno_id: terrenoId,
          é_contrato_antigo: true,
          data_vencimento: `${anoAtual}-06-15`,
        }),
      );

      // A tela envia a própria data_vencimento como data do reajuste
      const primeiro = await service.aplicarReajuste(contrato.id, {
        indice_de_reajuste: 5,
        data_do_reajuste: contrato.data_vencimento,
      });
      expect(primeiro.data_vencimento).toBe(`${anoAtual + 1}-06-15`);

      // A rotina de status preserva a nova data
      await service.atualizarStatusPorDataVencimento();
      const aposRotina = await service.findOne(contrato.id);
      expect(aposRotina.data_vencimento).toBe(`${anoAtual + 1}-06-15`);
      expect(aposRotina.status).not.toBe(StatusContrato.VENCIDO);

      // O reajuste do ano seguinte não é bloqueado pela regra de 365 dias
      const segundo = await service.aplicarReajuste(contrato.id, {
        indice_de_reajuste: 5,
        data_do_reajuste: aposRotina.data_vencimento,
      });
      expect(segundo.data_vencimento).toBe(`${anoAtual + 2}-06-15`);
    });

    it('NÃO deve alterar data_vencimento de contrato antigo especial', async () => {
      const contrato = await service.create(
        buildCreateDto({
          cliente_id: seedCliente(db),
          terreno_id: seedTerreno(db, 'disponivel'),
          é_contrato_antigo: true,
          contrato_especial: true,
          data_vencimento: '2026-06-15',
        }),
      );

      const atualizado = await service.aplicarReajuste(contrato.id, {
        indice_de_reajuste: 5,
        data_do_reajuste: '2026-06-15',
      });

      expect(atualizado.data_vencimento).toBe('2026-06-15');
    });

    it('NÃO deve recuar data_vencimento de contratos antigos', async () => {
      const clienteId = seedCliente(db);
      const terrenoId = seedTerreno(db, 'disponivel');

      // Future fixed date for contrato antigo
      const dataVencimentoFixa = futureDate(5);
      const dto = buildCreateDto({
        cliente_id: clienteId,
        terreno_id: terrenoId,
        é_contrato_antigo: true,
        data_vencimento: dataVencimentoFixa,
      });
      const contrato = await service.create(dto);

      const dataReajuste = futureDate(1);
      const contratoAtualizado = await service.aplicarReajuste(contrato.id, {
        indice_de_reajuste: 5,
        data_do_reajuste: dataReajuste,
      });

      expect(contratoAtualizado.data_vencimento).toBe(dataVencimentoFixa);
    });

    it('deve lançar BadRequestException se reajuste < 365 dias após o último', async () => {
      const clienteId = seedCliente(db);
      const terrenoId = seedTerreno(db, 'disponivel');

      const dto = buildCreateDto({
        cliente_id: clienteId,
        terreno_id: terrenoId,
      });
      const contrato = await service.create(dto);

      // Primeiro reajuste (hoje)
      const hoje = new Date().toISOString().split('T')[0];
      await service.aplicarReajuste(contrato.id, {
        indice_de_reajuste: 5,
        data_do_reajuste: hoje,
      });

      // Segundo reajuste amanhã (< 365 dias)
      const amanhaDate = new Date();
      amanhaDate.setDate(amanhaDate.getDate() + 1);
      const amanha = amanhaDate.toISOString().split('T')[0];

      await expect(
        service.aplicarReajuste(contrato.id, {
          indice_de_reajuste: 3,
          data_do_reajuste: amanha,
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('deve permitir reajuste se passados exatamente 365 dias', async () => {
      const clienteId = seedCliente(db);
      const terrenoId = seedTerreno(db, 'disponivel');

      const dto = buildCreateDto({
        cliente_id: clienteId,
        terreno_id: terrenoId,
      });
      const contrato = await service.create(dto);

      // Primeiro reajuste há 365 dias
      const dataAntiga = new Date();
      dataAntiga.setFullYear(dataAntiga.getFullYear() - 1);
      const dataAntigaStr = dataAntiga.toISOString().split('T')[0];

      db.prepare(`UPDATE contratos SET data_do_ultimo_reajuste = ? WHERE id = ?`).run(dataAntigaStr, contrato.id);

      // Reajuste hoje (passou 1 ano)
      const hoje = new Date().toISOString().split('T')[0];
      const atualizado = await service.aplicarReajuste(contrato.id, {
        indice_de_reajuste: 5,
        data_do_reajuste: hoje,
      });

      expect(atualizado.indice_de_reajuste).toBe(5);
    });

    it('deve resetar status para ATIVO se contrato estava VENCIDO', async () => {
      const clienteId = seedCliente(db);
      const terrenoId = seedTerreno(db, 'disponivel');

      // Far future assinatura so auto-status update won't override what we set manually
      const dto = buildCreateDto({
        cliente_id: clienteId,
        terreno_id: terrenoId,
        data_assinatura: futureDate(3),
      });
      const contrato = await service.create(dto);

      // Forçar status VENCIDO e também forçar data_vencimento para passado
      // (a ser sobrescrita pelo reajuste com data futura)
      db.prepare(`UPDATE contratos SET status = 'vencido', data_vencimento = '2020-01-01' WHERE id = ?`).run(contrato.id);

      // Reajuste com data futura vai recalcular data_vencimento → futuro, resetando status
      const contratoAtualizado = await service.aplicarReajuste(contrato.id, {
        indice_de_reajuste: 5,
        data_do_reajuste: futureDate(4),
      });

      expect(contratoAtualizado.status).toBe(StatusContrato.ATIVO);
    });

    it('deve lançar BadRequestException se índice não for fornecido', async () => {
      const clienteId = seedCliente(db);
      const terrenoId = seedTerreno(db, 'disponivel');

      const dto = buildCreateDto({
        cliente_id: clienteId,
        terreno_id: terrenoId,
      });
      const contrato = await service.create(dto);

      await expect(
        service.aplicarReajuste(contrato.id, {
          data_do_reajuste: '2025-01-15',
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ── atualizarStatusInadimplente ───────────────────────────────────────────

  describe('atualizarStatusInadimplente', () => {
    it('deve marcar contrato como INADIMPLENTE quando boleto vencido há > 7 dias', async () => {
      const clienteId = seedCliente(db);
      const terrenoId = seedTerreno(db, 'disponivel');

      const dto = buildCreateDto({
        cliente_id: clienteId,
        terreno_id: terrenoId,
      });
      const contrato = await service.create(dto);

      // Inserir boleto vencido há 10 dias
      const dataVencida = new Date();
      dataVencida.setDate(dataVencida.getDate() - 10);
      const dataStr = dataVencida.toISOString().split('T')[0];

      db.prepare(
        `INSERT INTO boletos (contrato_id, cliente_id, numero_boleto, parcela, valor_parcela, data_vencimento, status)
         VALUES (?, ?, 'BOL-TEST', 1, 5000, ?, 'aberto')`,
      ).run(contrato.id, clienteId, dataStr);

      await service.atualizarStatusInadimplente();

      const contratoAtualizado = db.prepare('SELECT status FROM contratos WHERE id = ?').get(contrato.id) as any;
      expect(contratoAtualizado.status).toBe(StatusContrato.INADIMPLENTE);
    });

    it('NÃO deve marcar como inadimplente se boleto venceu há < 7 dias', async () => {
      const clienteId = seedCliente(db);
      const terrenoId = seedTerreno(db, 'disponivel');

      const dto = buildCreateDto({
        cliente_id: clienteId,
        terreno_id: terrenoId,
      });
      const contrato = await service.create(dto);

      // Boleto vencido ontem
      const dataOntem = new Date();
      dataOntem.setDate(dataOntem.getDate() - 1);
      const dataStr = dataOntem.toISOString().split('T')[0];

      db.prepare(
        `INSERT INTO boletos (contrato_id, cliente_id, numero_boleto, parcela, valor_parcela, data_vencimento, status)
         VALUES (?, ?, 'BOL-RECENTE', 1, 5000, ?, 'aberto')`,
      ).run(contrato.id, clienteId, dataStr);

      await service.atualizarStatusInadimplente();

      const contratoAtualizado = db.prepare('SELECT status FROM contratos WHERE id = ?').get(contrato.id) as any;
      expect(contratoAtualizado.status).toBe(StatusContrato.ATIVO);
    });

    it('deve considerar boleto aberto_parcialmente como pendente para inadimplência', async () => {
      const clienteId = seedCliente(db);
      const terrenoId = seedTerreno(db, 'disponivel');

      const dto = buildCreateDto({
        cliente_id: clienteId,
        terreno_id: terrenoId,
      });
      const contrato = await service.create(dto);

      const dataVencida = new Date();
      dataVencida.setDate(dataVencida.getDate() - 10);
      const dataStr = dataVencida.toISOString().split('T')[0];

      db.prepare(
        `INSERT INTO boletos (contrato_id, cliente_id, numero_boleto, parcela, valor_parcela, data_vencimento, status, valor_pago)
         VALUES (?, ?, 'BOL-PARCIAL', 1, 5000, ?, 'aberto_parcialmente', 1000)`,
      ).run(contrato.id, clienteId, dataStr);

      await service.atualizarStatusInadimplente();

      const contratoAtualizado = db.prepare('SELECT status FROM contratos WHERE id = ?').get(contrato.id) as any;
      expect(contratoAtualizado.status).toBe(StatusContrato.INADIMPLENTE);
    });
  });

  // ── atualizarStatusPorDataVencimento ─────────────────────────────────────

  describe('atualizarStatusPorDataVencimento', () => {
    function insertContratoRaw(clienteId: number, terrenoId: number, dataVencimento: string, status = 'ativo', isAntigo = 0, quantidadeParcelas = 12) {
      const result = db
        .prepare(
          `INSERT INTO contratos
            (cliente_id, terreno_id, numero_contrato, data_assinatura, valor_total, valor_entrada,
             saldo_financiado, valor_parcela, quantidade_parcelas, saldo_devedor, status,
             data_vencimento, é_contrato_antigo, dia_do_vencimento)
           VALUES (?, ?, ?, '2023-01-01', 60000, 10000, 50000, 4166, ?, 50000, ?, ?, ?, 15)`,
        )
        .run(clienteId, terrenoId, `CONT-RAW-${Date.now()}-${Math.random()}`, quantidadeParcelas, status, dataVencimento, isAntigo);
      return result.lastInsertRowid as number;
    }

    it('deve atualizar status para VENCIDO quando data_vencimento passou', async () => {
      const clienteId = seedCliente(db);
      const terrenoId = seedTerreno(db, 'vendido');

      const contratoId = insertContratoRaw(clienteId, terrenoId, '2020-01-01');

      // Inserir boleto aberto para que não vá para FINALIZADO
      db.prepare(
        `INSERT INTO boletos (contrato_id, cliente_id, numero_boleto, parcela, valor_parcela, data_vencimento, status)
         VALUES (?, ?, 'BOL-A', 1, 5000, '2020-01-15', 'aberto')`,
      ).run(contratoId, clienteId);

      await service.atualizarStatusPorDataVencimento();

      const contrato = db.prepare('SELECT status FROM contratos WHERE id = ?').get(contratoId) as any;
      expect(contrato.status).toBe(StatusContrato.VENCIDO);
    });

    it('deve atualizar status para FINALIZADO quando todos os boletos estão liquidados e data venceu', async () => {
      const clienteId = seedCliente(db);
      const terrenoId = seedTerreno(db, 'vendido');

      const contratoId = insertContratoRaw(clienteId, terrenoId, '2020-01-01', 'ativo', 0, 1);

      // Todos os boletos liquidados
      db.prepare(
        `INSERT INTO boletos (contrato_id, cliente_id, numero_boleto, parcela, valor_parcela, data_vencimento, status)
         VALUES (?, ?, 'BOL-LIQ', 1, 5000, '2020-01-15', 'liquidado')`,
      ).run(contratoId, clienteId);

      await service.atualizarStatusPorDataVencimento();

      const contrato = db.prepare('SELECT status FROM contratos WHERE id = ?').get(contratoId) as any;
      expect(contrato.status).toBe(StatusContrato.FINALIZADO);
    });

    it('deve atualizar status para A_VENCER quando faltam ≤30 dias', async () => {
      const clienteId = seedCliente(db);
      const terrenoId = seedTerreno(db, 'vendido');

      // Data de vencimento daqui 15 dias
      const em15Dias = new Date();
      em15Dias.setDate(em15Dias.getDate() + 15);
      const dataStr = em15Dias.toISOString().split('T')[0];

      // Use é_contrato_antigo=1 so data_vencimento is NOT recalculated dynamically
      // (otherwise the calc would use data_assinatura + 1 year and override our 15-day window)
      const contratoId = insertContratoRaw(clienteId, terrenoId, dataStr, 'ativo', 1);

      await service.atualizarStatusPorDataVencimento();

      const contrato = db.prepare('SELECT status FROM contratos WHERE id = ?').get(contratoId) as any;
      expect(contrato.status).toBe(StatusContrato.A_VENCER);
    });

    it('deve limpar INADIMPLENTE quando nao ha boletos vencidos pendentes', async () => {
      const clienteId = seedCliente(db);
      const terrenoId = seedTerreno(db, 'disponivel');

      const dto = buildCreateDto({
        cliente_id: clienteId,
        terreno_id: terrenoId,
        data_assinatura: futureDate(1),
      });
      const contrato = await service.create(dto);

      db.prepare(`UPDATE contratos SET status = 'inadimplente' WHERE id = ?`).run(contrato.id);
      db.prepare(
        `INSERT INTO boletos (contrato_id, cliente_id, numero_boleto, parcela, valor_parcela, data_vencimento, status)
         VALUES (?, ?, 'BOL-FUTURO', 1, 5000, ?, 'aberto')`,
      ).run(contrato.id, clienteId, futureDate(1));

      await service.atualizarStatusPorDataVencimento();

      const contratoAtualizado = db.prepare('SELECT status FROM contratos WHERE id = ?').get(contrato.id) as any;
      expect(contratoAtualizado.status).toBe(StatusContrato.ATIVO);
    });
  });

  // ── update ────────────────────────────────────────────────────────────────

  describe('update', () => {
    it('deve bloquear alteração de numero_contrato', async () => {
      const clienteId = seedCliente(db);
      const terrenoId = seedTerreno(db, 'disponivel');

      const dto = buildCreateDto({
        cliente_id: clienteId,
        terreno_id: terrenoId,
      });
      const contrato = await service.create(dto);

      await expect(service.update(contrato.id, { numero_contrato: 'OUTRO-001' } as any)).rejects.toThrow(BadRequestException);
    });

    it('deve liberar terreno ao cancelar contrato', async () => {
      const clienteId = seedCliente(db);
      const terrenoId = seedTerreno(db, 'disponivel');

      const dto = buildCreateDto({
        cliente_id: clienteId,
        terreno_id: terrenoId,
      });
      const contrato = await service.create(dto);

      // Confirmar que terreno ficou vendido
      const terrenoAntes = db.prepare('SELECT status FROM terrenos WHERE id = ?').get(terrenoId) as any;
      expect(terrenoAntes.status).toBe('vendido');

      // Cancelar contrato
      await service.update(contrato.id, { status: StatusContrato.CANCELADO });

      const terrenoDepois = db.prepare('SELECT status FROM terrenos WHERE id = ?').get(terrenoId) as any;
      expect(terrenoDepois.status).toBe('disponivel');
    });

    it('deve manter status INATIVO após update e rotinas automáticas de status', async () => {
      const clienteId = seedCliente(db);
      const terrenoId = seedTerreno(db, 'disponivel');
      const contrato = await service.create(buildCreateDto({ cliente_id: clienteId, terreno_id: terrenoId }));

      // Boleto vencido há 10 dias: sem a proteção, viraria INADIMPLENTE
      const dataVencida = new Date();
      dataVencida.setDate(dataVencida.getDate() - 10);
      db.prepare(
        `INSERT INTO boletos (contrato_id, cliente_id, numero_boleto, parcela, valor_parcela, data_vencimento, status)
         VALUES (?, ?, 'BOL-INATIVO', 1, 5000, ?, 'aberto')`,
      ).run(contrato.id, clienteId, dataVencida.toISOString().split('T')[0]);

      const retornado = await service.update(contrato.id, { status: StatusContrato.INATIVO });
      expect(retornado.status).toBe(StatusContrato.INATIVO);

      await service.findAll();
      const noBanco = db.prepare('SELECT status FROM contratos WHERE id = ?').get(contrato.id) as any;
      expect(noBanco.status).toBe(StatusContrato.INATIVO);
    });

    it('deve atualizar dia_do_vencimento com valor válido', async () => {
      const clienteId = seedCliente(db);
      const terrenoId = seedTerreno(db, 'disponivel');

      const dto = buildCreateDto({
        cliente_id: clienteId,
        terreno_id: terrenoId,
      });
      const contrato = await service.create(dto);

      const atualizado = await service.update(contrato.id, {
        dia_do_vencimento: 20,
      });
      expect(atualizado.dia_do_vencimento).toBe(20);
    });

    it('deve lançar BadRequestException para dia_do_vencimento inválido', async () => {
      const clienteId = seedCliente(db);
      const terrenoId = seedTerreno(db, 'disponivel');

      const dto = buildCreateDto({
        cliente_id: clienteId,
        terreno_id: terrenoId,
      });
      const contrato = await service.create(dto);

      await expect(service.update(contrato.id, { dia_do_vencimento: 0 })).rejects.toThrow(BadRequestException);

      await expect(service.update(contrato.id, { dia_do_vencimento: 32 })).rejects.toThrow(BadRequestException);
    });
  });

  // ── sincronizarSaldoDevedor ───────────────────────────────────────────────

  describe('sincronizarSaldoDevedor', () => {
    it('deve atualizar saldo_devedor no banco após pagamento', async () => {
      const clienteId = seedCliente(db);
      const terrenoId = seedTerreno(db, 'disponivel');

      const dto = buildCreateDto({
        cliente_id: clienteId,
        terreno_id: terrenoId,
        valor_total: 60000,
        valor_entrada: 10000,
      });
      const contrato = await service.create(dto);

      // Pagar parcialmente
      db.prepare(
        `INSERT INTO boletos (contrato_id, cliente_id, numero_boleto, parcela, valor_parcela, data_vencimento, status, valor_pago)
         VALUES (?, ?, 'BOL-PAGO', 1, 5000, '2024-02-15', 'baixado', 5000)`,
      ).run(contrato.id, clienteId);

      const contratoAtualizado = await service.sincronizarSaldoDevedor(contrato.id);

      // 11 parcelas restantes x 4166.67 (50000 / 12)
      expect(contratoAtualizado.saldo_devedor).toBe(45833.37);
    });
  });

  // ── remove ────────────────────────────────────────────────────────────────

  describe('findOne', () => {
    it('deve lançar NotFoundException para contrato inexistente', async () => {
      await expect(service.findOne(99999)).rejects.toThrow(NotFoundException);
    });

    it('deve retornar contrato com cliente_nome via JOIN', async () => {
      const clienteId = seedCliente(db, { nome_completo: 'Maria Oliveira' });
      const terrenoId = seedTerreno(db, 'disponivel');

      const dto = buildCreateDto({
        cliente_id: clienteId,
        terreno_id: terrenoId,
      });
      const contrato = await service.create(dto);

      const found = await service.findOne(contrato.id);
      expect(found.cliente_nome).toBe('Maria Oliveira');
    });
  });
});
