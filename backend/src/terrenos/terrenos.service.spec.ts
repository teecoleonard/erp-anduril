import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import Database from 'better-sqlite3';
import { TerrenosService } from './terrenos.service';
import { DatabaseService } from '../database/database.service';
import { StatusTerreno } from './dto/create-terreno.dto';

// ─── Helpers ─────────────────────────────────────────────────────────────────

function createInMemoryDb(): Database.Database {
  const db = new Database(':memory:');
  db.exec(`
    CREATE TABLE terrenos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      matricula TEXT,
      descricao TEXT,
      lote TEXT,
      quadra TEXT,
      area REAL,
      logradouro TEXT,
      preco REAL NOT NULL,
      custo REAL,
      condicoes_pagamento TEXT,
      status TEXT NOT NULL DEFAULT 'disponivel',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE contratos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      terreno_id INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'ativo'
    );
  `);
  return db;
}

function buildDto(override: Partial<any> = {}) {
  return {
    matricula: override.matricula ?? `MAT-${Date.now()}`,
    preco: override.preco ?? 50000,
    status: override.status ?? StatusTerreno.DISPONIVEL,
    ...override,
  };
}

// ─── Suite ────────────────────────────────────────────────────────────────────

describe('TerrenosService', () => {
  let service: TerrenosService;
  let db: Database.Database;

  beforeEach(async () => {
    db = createInMemoryDb();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TerrenosService,
        { provide: DatabaseService, useValue: { getDb: jest.fn().mockReturnValue(db) } },
      ],
    }).compile();

    service = module.get<TerrenosService>(TerrenosService);
  });

  afterEach(() => db.close());

  // ── create ────────────────────────────────────────────────────────────────

  describe('create', () => {
    it('deve criar terreno com status DISPONIVEL por padrão', async () => {
      const dto = buildDto({ status: undefined });
      const terreno = await service.create(dto);

      expect(terreno.id).toBeDefined();
      expect(terreno.status).toBe(StatusTerreno.DISPONIVEL);
    });

    it('deve lançar ConflictException para matrícula duplicada', async () => {
      await service.create(buildDto({ matricula: 'MAT-DUP' }));
      await expect(service.create(buildDto({ matricula: 'MAT-DUP' }))).rejects.toThrow(
        ConflictException,
      );
    });

    it('deve criar terreno sem matrícula (matrícula é opcional)', async () => {
      const dto = buildDto({ matricula: undefined });
      const terreno = await service.create(dto);
      expect(terreno.id).toBeDefined();
    });

    it('deve armazenar area, lote e quadra corretamente', async () => {
      const dto = buildDto({
        area: 250.5,
        lote: '10',
        quadra: 'B',
        logradouro: 'Rua das Flores',
      });
      const terreno = await service.create(dto);

      expect(terreno.area).toBe(250.5);
      expect(terreno.lote).toBe('10');
      expect(terreno.quadra).toBe('B');
      expect(terreno.logradouro).toBe('Rua das Flores');
    });
  });

  // ── findAll ───────────────────────────────────────────────────────────────

  describe('findAll', () => {
    it('deve retornar lista vazia se não houver terrenos', async () => {
      const result = await service.findAll();
      expect(result).toEqual([]);
    });

    it('deve retornar todos os terrenos ordenados por matrícula', async () => {
      await service.create(buildDto({ matricula: 'MAT-Z' }));
      await service.create(buildDto({ matricula: 'MAT-A' }));

      const result = await service.findAll();
      expect(result[0].matricula).toBe('MAT-A');
      expect(result[1].matricula).toBe('MAT-Z');
    });
  });

  // ── findOne ───────────────────────────────────────────────────────────────

  describe('findOne', () => {
    it('deve retornar terreno existente', async () => {
      const criado = await service.create(buildDto({ matricula: 'MAT-001' }));
      const encontrado = await service.findOne(criado.id);
      expect(encontrado.matricula).toBe('MAT-001');
    });

    it('deve lançar NotFoundException para ID inexistente', async () => {
      await expect(service.findOne(99999)).rejects.toThrow(NotFoundException);
    });
  });

  // ── update ────────────────────────────────────────────────────────────────

  describe('update', () => {
    it('deve atualizar preco e logradouro', async () => {
      const terreno = await service.create(buildDto());
      const atualizado = await service.update(terreno.id, {
        preco: 75000,
        logradouro: 'Av. Brasil',
      });
      expect(atualizado.preco).toBe(75000);
      expect(atualizado.logradouro).toBe('Av. Brasil');
    });

    it('deve lançar BadRequestException sem campos', async () => {
      const terreno = await service.create(buildDto());
      await expect(service.update(terreno.id, {})).rejects.toThrow(BadRequestException);
    });

    it('deve lançar ConflictException ao atualizar matrícula para uma que já existe', async () => {
      await service.create(buildDto({ matricula: 'MAT-X' }));
      const terreno2 = await service.create(buildDto({ matricula: 'MAT-Y' }));

      await expect(service.update(terreno2.id, { matricula: 'MAT-X' })).rejects.toThrow(
        ConflictException,
      );
    });

    it('deve lançar NotFoundException para ID inexistente', async () => {
      await expect(service.update(99999, { preco: 1000 })).rejects.toThrow(NotFoundException);
    });
  });

  // ── transições de status ──────────────────────────────────────────────────

  describe('transições de status', () => {
    it('DISPONIVEL → RESERVADO deve ser permitido', async () => {
      const terreno = await service.create(buildDto({ status: StatusTerreno.DISPONIVEL }));
      const atualizado = await service.update(terreno.id, { status: StatusTerreno.RESERVADO });
      expect(atualizado.status).toBe(StatusTerreno.RESERVADO);
    });

    it('DISPONIVEL → VENDIDO deve ser permitido', async () => {
      const terreno = await service.create(buildDto({ status: StatusTerreno.DISPONIVEL }));
      const atualizado = await service.update(terreno.id, { status: StatusTerreno.VENDIDO });
      expect(atualizado.status).toBe(StatusTerreno.VENDIDO);
    });

    it('RESERVADO → DISPONIVEL deve ser permitido', async () => {
      const terreno = await service.create(buildDto({ status: StatusTerreno.RESERVADO }));
      const atualizado = await service.update(terreno.id, { status: StatusTerreno.DISPONIVEL });
      expect(atualizado.status).toBe(StatusTerreno.DISPONIVEL);
    });

    it('VENDIDO → DISPONIVEL com contrato ativo deve lançar BadRequestException', async () => {
      const terreno = await service.create(buildDto({ status: StatusTerreno.VENDIDO }));

      // Criar contrato ativo no terreno
      db.prepare(`INSERT INTO contratos (terreno_id, status) VALUES (?, 'ativo')`).run(terreno.id);

      await expect(
        service.update(terreno.id, { status: StatusTerreno.DISPONIVEL }),
      ).rejects.toThrow(BadRequestException);
    });

    it('VENDIDO → DISPONIVEL sem contratos ativos deve ser permitido', async () => {
      const terreno = await service.create(buildDto({ status: StatusTerreno.VENDIDO }));
      // Sem contratos => pode liberar
      const atualizado = await service.update(terreno.id, { status: StatusTerreno.DISPONIVEL });
      expect(atualizado.status).toBe(StatusTerreno.DISPONIVEL);
    });
  });

  // ── remove ────────────────────────────────────────────────────────────────

  describe('remove', () => {
    it('deve remover terreno sem contratos vinculados', async () => {
      const terreno = await service.create(buildDto());
      await service.remove(terreno.id);
      await expect(service.findOne(terreno.id)).rejects.toThrow(NotFoundException);
    });

    it('deve lançar ConflictException ao remover terreno com contratos', async () => {
      const terreno = await service.create(buildDto());
      db.prepare(`INSERT INTO contratos (terreno_id, status) VALUES (?, 'ativo')`).run(terreno.id);

      await expect(service.remove(terreno.id)).rejects.toThrow(ConflictException);
    });

    it('deve lançar NotFoundException ao remover ID inexistente', async () => {
      await expect(service.remove(99999)).rejects.toThrow(NotFoundException);
    });
  });
});
