import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import Database from 'better-sqlite3';
import { BoletosService } from './boletos.service';
import { DatabaseService } from '../database/database.service';
import { BancoProviderFactory } from './providers/banco-provider.factory';
import { ContratosService } from '../contratos/contratos.service';
import { StatusBoleto } from './dto/update-boleto.dto';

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
    CREATE TABLE cadastro_simplificado (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      cadastro_contratual_id INTEGER NOT NULL,
      nome_completo TEXT NOT NULL,
      cpf_cnpj TEXT NOT NULL
    );
    CREATE TABLE contratos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      cliente_id INTEGER NOT NULL,
      terreno_id INTEGER NOT NULL,
      numero_contrato TEXT NOT NULL,
      data_assinatura TEXT NOT NULL,
      valor_total REAL NOT NULL,
      valor_entrada REAL DEFAULT 0,
      saldo_financiado REAL NOT NULL,
      valor_parcela REAL NOT NULL,
      primeira_parcela REAL,
      taxa REAL DEFAULT 0,
      quantidade_parcelas INTEGER NOT NULL,
      saldo_devedor REAL NOT NULL,
      dia_do_vencimento INTEGER DEFAULT 10,
      mes_inicio_pagamento INTEGER,
      ano_inicio_pagamento INTEGER,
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
    CREATE TABLE remessa_boletos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      remessa_id INTEGER NOT NULL,
      boleto_id INTEGER NOT NULL
    );
    CREATE TABLE remessas_cnab (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      numero_remessa TEXT
    );
  `);
  return db;
}

function seedCliente(db: Database.Database) {
  return (
    db
      .prepare(`INSERT INTO cadastro_contratual (nome_completo, cpf_cnpj) VALUES ('Cliente Teste', '11144477735')`)
      .run().lastInsertRowid as number
  );
}

function seedContrato(
  db: Database.Database,
  clienteId: number,
  override: Partial<any> = {},
) {
  const defaults = {
    terreno_id: 1,
    numero_contrato: `CONT-${Date.now()}`,
    data_assinatura: '2024-01-10',
    valor_total: 60000,
    valor_entrada: 10000,
    saldo_financiado: 50000,
    valor_parcela: 4166.67,
    primeira_parcela: 4166.67,
    quantidade_parcelas: 12,
    saldo_devedor: 50000,
    dia_do_vencimento: 10,
    mes_inicio_pagamento: undefined as number | undefined,
    ano_inicio_pagamento: undefined as number | undefined,
    ...override,
  };

  return (
    db
      .prepare(
        `INSERT INTO contratos (cliente_id, terreno_id, numero_contrato, data_assinatura,
          valor_total, valor_entrada, saldo_financiado, valor_parcela, primeira_parcela,
          quantidade_parcelas, saldo_devedor, dia_do_vencimento, mes_inicio_pagamento, ano_inicio_pagamento)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        clienteId,
        defaults.terreno_id,
        defaults.numero_contrato,
        defaults.data_assinatura,
        defaults.valor_total,
        defaults.valor_entrada,
        defaults.saldo_financiado,
        defaults.valor_parcela,
        defaults.primeira_parcela,
        defaults.quantidade_parcelas,
        defaults.saldo_devedor,
        defaults.dia_do_vencimento,
        defaults.mes_inicio_pagamento ?? null,
        defaults.ano_inicio_pagamento ?? null,
      ).lastInsertRowid as number
  );
}

function seedBoleto(
  db: Database.Database,
  contratoId: number,
  clienteId: number,
  override: Partial<any> = {},
) {
  const defaults = {
    numero_boleto: `BOL-${Date.now()}-${Math.random()}`,
    parcela: 1,
    valor_parcela: 4166.67,
    data_vencimento: '2024-02-10',
    status: 'aberto',
    valor_pago: null,
    ...override,
  };

  return (
    db
      .prepare(
        `INSERT INTO boletos (contrato_id, cliente_id, numero_boleto, parcela, valor_parcela, data_vencimento, status, valor_pago)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        contratoId,
        clienteId,
        defaults.numero_boleto,
        defaults.parcela,
        defaults.valor_parcela,
        defaults.data_vencimento,
        defaults.status,
        defaults.valor_pago,
      ).lastInsertRowid as number
  );
}

// ─── Suite ────────────────────────────────────────────────────────────────────

describe('BoletosService', () => {
  let service: BoletosService;
  let db: Database.Database;
  let mockContratosService: jest.Mocked<ContratosService>;

  beforeEach(async () => {
    db = createInMemoryDb();

    const mockDbService = { getDb: jest.fn().mockReturnValue(db) };

    // Mock mínimo do provider de banco (Sicoob)
    const mockProvider = {
      calcularCodigoBarras: jest.fn().mockReturnValue('00000.00000 00000.000000 00000.000000 0 00000000000000'),
      calcularLinhaDigitavel: jest.fn().mockReturnValue('00000.000000 00000.000000 00000.000000 0 00000000000000'),
    };
    const mockBancoProviderFactory = {
      getProvider: jest.fn().mockReturnValue(mockProvider),
    };

    mockContratosService = {
      sincronizarSaldoDevedor: jest.fn().mockResolvedValue({}),
      recalcularSaldoDevedor: jest.fn().mockReturnValue(0),
    } as any;

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BoletosService,
        { provide: DatabaseService, useValue: mockDbService },
        { provide: BancoProviderFactory, useValue: mockBancoProviderFactory },
        { provide: ContratosService, useValue: mockContratosService },
      ],
    }).compile();

    service = module.get<BoletosService>(BoletosService);
  });

  afterEach(() => {
    db.close();
  });

  // ── atualizarBoletosVencidos ──────────────────────────────────────────────

  describe('atualizarBoletosVencidos', () => {
    it('deve marcar boleto ABERTO com data passada como VENCIDO', async () => {
      const clienteId = seedCliente(db);
      const contratoId = seedContrato(db, clienteId);
      const boletoId = seedBoleto(db, contratoId, clienteId, {
        data_vencimento: '2020-01-01',
        status: 'aberto',
      });

      await service.atualizarBoletosVencidos();

      const boleto = db.prepare('SELECT status FROM boletos WHERE id = ?').get(boletoId) as any;
      expect(boleto.status).toBe('vencido');
    });

    it('NÃO deve alterar boleto LIQUIDADO mesmo com data passada', async () => {
      const clienteId = seedCliente(db);
      const contratoId = seedContrato(db, clienteId);
      const boletoId = seedBoleto(db, contratoId, clienteId, {
        data_vencimento: '2020-01-01',
        status: 'liquidado',
      });

      await service.atualizarBoletosVencidos();

      const boleto = db.prepare('SELECT status FROM boletos WHERE id = ?').get(boletoId) as any;
      expect(boleto.status).toBe('liquidado');
    });

    it('NÃO deve alterar boleto CANCELADO', async () => {
      const clienteId = seedCliente(db);
      const contratoId = seedContrato(db, clienteId);
      const boletoId = seedBoleto(db, contratoId, clienteId, {
        data_vencimento: '2020-01-01',
        status: 'cancelado',
      });

      await service.atualizarBoletosVencidos();

      const boleto = db.prepare('SELECT status FROM boletos WHERE id = ?').get(boletoId) as any;
      expect(boleto.status).toBe('cancelado');
    });

    it('NÃO deve marcar boleto com data futura como VENCIDO', async () => {
      const clienteId = seedCliente(db);
      const contratoId = seedContrato(db, clienteId);
      const boletoId = seedBoleto(db, contratoId, clienteId, {
        data_vencimento: '2099-01-01',
        status: 'aberto',
      });

      await service.atualizarBoletosVencidos();

      const boleto = db.prepare('SELECT status FROM boletos WHERE id = ?').get(boletoId) as any;
      expect(boleto.status).toBe('aberto');
    });
  });

  // ── update — liquidação manual ────────────────────────────────────────────

  describe('update — liquidação manual', () => {
    it('deve setar status BAIXADO para pagamento total (centavos → reais)', async () => {
      const clienteId = seedCliente(db);
      const contratoId = seedContrato(db, clienteId);
      // valor_parcela salvo em REAIS = 100.00
      const boletoId = seedBoleto(db, contratoId, clienteId, {
        valor_parcela: 100.0,
        status: 'aberto',
        data_vencimento: '2099-01-01',
      });

      // Frontend envia valor_pago em CENTAVOS
      await service.update(boletoId, { valor_pago: 10000 }); // 100.00 reais em centavos

      const boleto = db.prepare('SELECT status, valor_pago FROM boletos WHERE id = ?').get(boletoId) as any;
      expect(boleto.status).toBe(StatusBoleto.BAIXADO);
      // No banco o valor é salvo em REAIS
      expect(boleto.valor_pago).toBeCloseTo(100.0, 2);
    });

    it('deve setar status ABERTO_PARCIALMENTE para pagamento parcial', async () => {
      const clienteId = seedCliente(db);
      const contratoId = seedContrato(db, clienteId);
      const boletoId = seedBoleto(db, contratoId, clienteId, {
        valor_parcela: 100.0,
        status: 'aberto',
        data_vencimento: '2099-01-01',
      });

      // Paga 50 reais (5000 centavos) de 100 reais
      await service.update(boletoId, { valor_pago: 5000 });

      const boleto = db.prepare('SELECT status, valor_pago FROM boletos WHERE id = ?').get(boletoId) as any;
      expect(boleto.status).toBe(StatusBoleto.ABERTO_PARCIALMENTE);
      expect(boleto.valor_pago).toBeCloseTo(50.0, 2);
    });

    it('deve chamar sincronizarSaldoDevedor após liquidação', async () => {
      const clienteId = seedCliente(db);
      const contratoId = seedContrato(db, clienteId);
      const boletoId = seedBoleto(db, contratoId, clienteId, {
        valor_parcela: 100.0,
        status: 'aberto',
        data_vencimento: '2099-01-01',
      });

      await service.update(boletoId, { valor_pago: 10000 });

      expect(mockContratosService.sincronizarSaldoDevedor).toHaveBeenCalledWith(contratoId);
    });

    it('deve registrar observacoes no debug e salvar ao liquidar manualmente', async () => {
      const consoleSpy = jest.spyOn(console, 'log').mockImplementation(() => undefined);
      try {
        const clienteId = seedCliente(db);
        const contratoId = seedContrato(db, clienteId);
        const boletoId = seedBoleto(db, contratoId, clienteId, {
          valor_parcela: 100.0,
          status: 'aberto',
          data_vencimento: '2099-01-01',
        });

        await service.update(boletoId, {
          valor_pago: 10000,
          observacoes: 'Pagamento por PIX',
        });

        const boleto = db.prepare('SELECT observacoes FROM boletos WHERE id = ?').get(boletoId) as any;
        expect(boleto.observacoes).toBe('Pagamento por PIX');
        expect(consoleSpy).toHaveBeenCalledWith(`[BOLETO ${boletoId}] Observacoes: Pagamento por PIX`);
      } finally {
        consoleSpy.mockRestore();
      }
    });

    it('deve lançar BadRequestException para valor_pago inválido (zero ou negativo)', async () => {
      const clienteId = seedCliente(db);
      const contratoId = seedContrato(db, clienteId);
      const boletoId = seedBoleto(db, contratoId, clienteId, {
        valor_parcela: 100.0,
        status: 'aberto',
        data_vencimento: '2099-01-01',
      });

      await expect(service.update(boletoId, { valor_pago: 0 })).rejects.toThrow(BadRequestException);
    });

    it('deve limpar data_pagamento e valor_pago ao reverter para ABERTO', async () => {
      const clienteId = seedCliente(db);
      const contratoId = seedContrato(db, clienteId);
      const boletoId = seedBoleto(db, contratoId, clienteId, {
        valor_parcela: 100.0,
        // aberto_parcialmente pode reverter para aberto
        status: 'aberto_parcialmente',
        data_vencimento: '2099-01-01',
        valor_pago: 50,
      });
      // Forçar data_pagamento para simular que havia sido setada
      db.prepare(`UPDATE boletos SET data_pagamento = '2024-01-15' WHERE id = ?`).run(boletoId);

      await service.update(boletoId, { status: StatusBoleto.ABERTO });

      const boleto = db.prepare('SELECT status, data_pagamento, valor_pago FROM boletos WHERE id = ?').get(boletoId) as any;
      expect(boleto.status).toBe('aberto');
      expect(boleto.data_pagamento).toBeNull();
      expect(boleto.valor_pago).toBeNull();
    });

  });

  // ── gerarBoletosManualmente ───────────────────────────────────────────────

  describe('gerarBoletosManualmente', () => {
    it('deve gerar boletos para parcelas específicas de um contrato', async () => {
      const clienteId = seedCliente(db);
      const contratoId = seedContrato(db, clienteId, {
        quantidade_parcelas: 6,
        dia_do_vencimento: 10,
        data_assinatura: '2024-01-05',
      });

      const resultado = await service.gerarBoletosManualmente({
        contrato_id: contratoId,
        parcelas: [1, 2, 3],
      });

      expect(resultado.quantidadeGerados).toBe(3);
      expect(resultado.boletosIds).toHaveLength(3);

      // Verificar que foram inseridos no banco
      const boletos = db
        .prepare('SELECT * FROM boletos WHERE contrato_id = ? ORDER BY parcela ASC')
        .all(contratoId) as any[];
      expect(boletos).toHaveLength(3);
      expect(boletos[0].parcela).toBe(1);
      expect(boletos[1].parcela).toBe(2);
    });

    it('deve usar dia_do_vencimento nas datas dos boletos (não dia da assinatura)', async () => {
      const clienteId = seedCliente(db);
      const contratoId = seedContrato(db, clienteId, {
        quantidade_parcelas: 3,
        dia_do_vencimento: 20,      // ← 20 é o dia de vencimento
        data_assinatura: '2024-01-05', // ← 5 é o dia da assinatura (NÃO deve ser usado)
      });

      await service.gerarBoletosManualmente({
        contrato_id: contratoId,
        parcelas: [1],
      });

      const boleto = db
        .prepare('SELECT data_vencimento FROM boletos WHERE contrato_id = ? AND parcela = 1')
        .get(contratoId) as any;

      // Parcela 1 = mês seguinte ao da assinatura = fev/2024, dia 20
      expect(boleto.data_vencimento).toBe('2024-02-20');
    });

    it('deve usar mês/ano de carência e dia_do_vencimento nas datas dos boletos', async () => {
      const clienteId = seedCliente(db);
      const contratoId = seedContrato(db, clienteId, {
        quantidade_parcelas: 3,
        dia_do_vencimento: 20,
        data_assinatura: '2024-01-05',
        mes_inicio_pagamento: 4,
        ano_inicio_pagamento: 2024,
      });

      await service.gerarBoletosManualmente({
        contrato_id: contratoId,
        parcelas: [1, 2],
      });

      const boletos = db
        .prepare('SELECT parcela, data_vencimento FROM boletos WHERE contrato_id = ? ORDER BY parcela ASC')
        .all(contratoId) as any[];

      expect(boletos[0].data_vencimento).toBe('2024-04-20');
      expect(boletos[1].data_vencimento).toBe('2024-05-20');
    });

    it('NÃO deve duplicar boleto existente e não cancelado', async () => {
      const clienteId = seedCliente(db);
      const contratoId = seedContrato(db, clienteId, { quantidade_parcelas: 3 });

      // Gerar parcela 1 primeiro
      await service.gerarBoletosManualmente({ contrato_id: contratoId, parcelas: [1] });

      // Tentar gerar parcela 1 novamente
      const resultado = await service.gerarBoletosManualmente({
        contrato_id: contratoId,
        parcelas: [1],
      });

      expect(resultado.quantidadeGerados).toBe(0);

      const total = db
        .prepare('SELECT COUNT(*) as cnt FROM boletos WHERE contrato_id = ? AND parcela = 1')
        .get(contratoId) as any;
      expect(total.cnt).toBe(1);
    });

    it('deve gerar novo boleto para parcela cancelada', async () => {
      const clienteId = seedCliente(db);
      const contratoId = seedContrato(db, clienteId, { quantidade_parcelas: 3 });

      // Inserir boleto cancelado na parcela 1
      seedBoleto(db, contratoId, clienteId, { parcela: 1, status: 'cancelado' });

      const resultado = await service.gerarBoletosManualmente({
        contrato_id: contratoId,
        parcelas: [1],
      });

      expect(resultado.quantidadeGerados).toBe(1);
    });

    it('deve lançar NotFoundException se contrato não existir', async () => {
      await expect(
        service.gerarBoletosManualmente({ contrato_id: 99999 }),
      ).rejects.toThrow(NotFoundException);
    });

    it('deve lançar BadRequestException sem filtros', async () => {
      await expect(service.gerarBoletosManualmente({})).rejects.toThrow(
        BadRequestException,
      );
    });

    it('deve gerar boletos por mês/ano usando dia_do_vencimento (não dia da assinatura)', async () => {
      const clienteId = seedCliente(db);
      const contratoId = seedContrato(db, clienteId, {
        quantidade_parcelas: 12,
        dia_do_vencimento: 25,       // ← dia de vencimento = 25
        data_assinatura: '2024-01-03', // ← dia da assinatura = 3 (NÃO deve ser usado)
      });

      // Gerar boletos de fevereiro/2024
      await service.gerarBoletosManualmente({ mes: 2, ano: 2024 });

      const boletoFev = db
        .prepare('SELECT data_vencimento FROM boletos WHERE contrato_id = ? AND parcela = 1')
        .get(contratoId) as any;

      // Deve ser dia 25 de fevereiro/2024
      expect(boletoFev?.data_vencimento).toBe('2024-02-25');
    });

    it('deve respeitar limite de dias do mês (ex: dia 31 vira dia 29 em fev bissexto)', async () => {
      const clienteId = seedCliente(db);
      const contratoId = seedContrato(db, clienteId, {
        quantidade_parcelas: 12,
        dia_do_vencimento: 31,       // ← dia de vencimento = 31
        data_assinatura: '2024-01-05',
      });

      // Fevereiro de 2024 (bissexto) tem 29 dias
      await service.gerarBoletosManualmente({ mes: 2, ano: 2024 });

      const boletoFev = db
        .prepare('SELECT data_vencimento FROM boletos WHERE contrato_id = ? AND parcela = 1')
        .get(contratoId) as any;

      expect(boletoFev?.data_vencimento).toBe('2024-02-29');

      // Novembro de 2024 tem 30 dias
      await service.gerarBoletosManualmente({ mes: 11, ano: 2024 });
      const boletoNov = db
        .prepare("SELECT data_vencimento FROM boletos WHERE contrato_id = ? AND data_vencimento LIKE '2024-11-%'")
        .get(contratoId) as any;
      expect(boletoNov?.data_vencimento).toBe('2024-11-30');
    });
  });

  // ── findByIds ─────────────────────────────────────────────────────────────

  describe('findByIds', () => {
    it('deve retornar boletos na mesma ordem dos IDs passados', async () => {
      const clienteId = seedCliente(db);
      const contratoId = seedContrato(db, clienteId, { quantidade_parcelas: 3 });

      const id1 = seedBoleto(db, contratoId, clienteId, { parcela: 1 });
      const id2 = seedBoleto(db, contratoId, clienteId, { parcela: 2 });
      const id3 = seedBoleto(db, contratoId, clienteId, { parcela: 3 });

      // Solicitar em ordem inversa
      const boletos = await service.findByIds([id3, id1, id2]);
      expect(boletos[0].id).toBe(id3);
      expect(boletos[1].id).toBe(id1);
      expect(boletos[2].id).toBe(id2);
    });

    it('deve lançar NotFoundException para IDs não encontrados', async () => {
      await expect(service.findByIds([99999])).rejects.toThrow(NotFoundException);
    });

    it('deve retornar array vazio se passado array vazio', async () => {
      const result = await service.findByIds([]);
      expect(result).toEqual([]);
    });

    it('deve lançar BadRequestException para IDs inválidos', async () => {
      await expect(service.findByIds([-1])).rejects.toThrow(BadRequestException);
      await expect(service.findByIds([0])).rejects.toThrow(BadRequestException);
      await expect(service.findByIds([1.5])).rejects.toThrow(BadRequestException);
    });
  });

  // ── findByContrato ────────────────────────────────────────────────────────

  describe('findByContrato', () => {
    it('deve retornar boletos do contrato ordenados por parcela', async () => {
      const clienteId = seedCliente(db);
      const contratoId = seedContrato(db, clienteId, { quantidade_parcelas: 3 });

      // Inserir em ordem inversa
      seedBoleto(db, contratoId, clienteId, { parcela: 3 });
      seedBoleto(db, contratoId, clienteId, { parcela: 1 });
      seedBoleto(db, contratoId, clienteId, { parcela: 2 });

      const boletos = await service.findByContrato(contratoId);

      expect(boletos).toHaveLength(3);
      expect(boletos[0].parcela).toBe(1);
      expect(boletos[1].parcela).toBe(2);
      expect(boletos[2].parcela).toBe(3);
    });
  });
});
