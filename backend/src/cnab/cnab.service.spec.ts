import { NotFoundException } from '@nestjs/common';
import Database from 'better-sqlite3';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { CnabService } from './cnab.service';

function createInMemoryDb(): Database.Database {
  const db = new Database(':memory:');
  db.exec(`
    CREATE TABLE remessas_cnab (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      numero_remessa TEXT NOT NULL,
      arquivo_gerado TEXT,
      conteudo_gerado TEXT
    );

    CREATE TABLE retornos_cnab (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      numero_retorno TEXT NOT NULL,
      arquivo_processado TEXT,
      conteudo_original TEXT
    );
  `);
  return db;
}

describe('CnabService - downloads de histórico', () => {
  let db: Database.Database;
  let service: CnabService;
  let tempDirs: string[];

  beforeEach(() => {
    db = createInMemoryDb();
    tempDirs = [];

    const mockDatabaseService = {
      getDb: jest.fn().mockReturnValue(db),
    };

    service = new CnabService(
      {} as any,
      {} as any,
      mockDatabaseService as any,
    );
  });

  afterEach(() => {
    db.close();
    for (const dir of tempDirs) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  function criarArquivoTemporario(nome: string, conteudo: string, encoding: BufferEncoding = 'utf8'): string {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cnab-historico-'));
    tempDirs.push(dir);
    const filePath = path.join(dir, nome);
    fs.writeFileSync(filePath, conteudo, { encoding });
    return filePath;
  }

  it('deve baixar remessa usando conteudo_gerado quando disponível', async () => {
    const result = db
      .prepare(
        `INSERT INTO remessas_cnab (numero_remessa, arquivo_gerado, conteudo_gerado)
         VALUES (?, ?, ?)`,
      )
      .run('REM-001', 'C:\\legacy\\remessa_snapshot.txt', 'LINHA1\r\nLINHA2');

    const response = await service.downloadRemessaHistorico(Number(result.lastInsertRowid));

    expect(response.nomeArquivo).toBe('remessa_snapshot.txt');
    expect(response.conteudo).toBe('LINHA1\r\nLINHA2');
  });

  it('deve baixar remessa legada via arquivo_gerado quando não houver snapshot', async () => {
    const arquivoLegado = criarArquivoTemporario('remessa-legado.txt', 'REMESSA LEGADO', 'ascii');
    const result = db
      .prepare(
        `INSERT INTO remessas_cnab (numero_remessa, arquivo_gerado, conteudo_gerado)
         VALUES (?, ?, NULL)`,
      )
      .run('REM-LEGADO', arquivoLegado);

    const response = await service.downloadRemessaHistorico(Number(result.lastInsertRowid));

    expect(response.nomeArquivo).toBe('remessa-legado.txt');
    expect(response.conteudo).toBe('REMESSA LEGADO');
  });

  it('deve retornar erro claro quando remessa não tiver snapshot nem arquivo legado', async () => {
    const result = db
      .prepare(
        `INSERT INTO remessas_cnab (numero_remessa, arquivo_gerado, conteudo_gerado)
         VALUES (?, NULL, NULL)`,
      )
      .run('REM-SEM-FONTE');

    await expect(
      service.downloadRemessaHistorico(Number(result.lastInsertRowid)),
    ).rejects.toThrow(NotFoundException);

    await expect(
      service.downloadRemessaHistorico(Number(result.lastInsertRowid)),
    ).rejects.toThrow('indisponível');
  });

  it('deve baixar retorno usando conteudo_original quando disponível', async () => {
    const result = db
      .prepare(
        `INSERT INTO retornos_cnab (numero_retorno, arquivo_processado, conteudo_original)
         VALUES (?, ?, ?)`,
      )
      .run('RET-001', 'C:\\legacy\\retorno_original.ret', 'CONTEUDO ORIGINAL');

    const response = await service.downloadRetornoHistorico(Number(result.lastInsertRowid));

    expect(response.nomeArquivo).toBe('retorno_original.ret');
    expect(response.conteudo).toBe('CONTEUDO ORIGINAL');
  });

  it('deve baixar retorno legado via arquivo_processado quando não houver conteudo_original', async () => {
    const arquivoLegado = criarArquivoTemporario('retorno-legado.ret', 'RETORNO LEGADO', 'latin1');
    const result = db
      .prepare(
        `INSERT INTO retornos_cnab (numero_retorno, arquivo_processado, conteudo_original)
         VALUES (?, ?, NULL)`,
      )
      .run('RET-LEGADO', arquivoLegado);

    const response = await service.downloadRetornoHistorico(Number(result.lastInsertRowid));

    expect(response.nomeArquivo).toBe('retorno-legado.ret');
    expect(response.conteudo).toBe('RETORNO LEGADO');
  });

  it('deve retornar erro claro quando retorno não tiver fonte de conteúdo', async () => {
    const result = db
      .prepare(
        `INSERT INTO retornos_cnab (numero_retorno, arquivo_processado, conteudo_original)
         VALUES (?, NULL, NULL)`,
      )
      .run('RET-SEM-FONTE');

    await expect(
      service.downloadRetornoHistorico(Number(result.lastInsertRowid)),
    ).rejects.toThrow(NotFoundException);

    await expect(
      service.downloadRetornoHistorico(Number(result.lastInsertRowid)),
    ).rejects.toThrow('indisponível');
  });
});
