import { Test, TestingModule } from '@nestjs/testing';
import { RemessaService } from './remessa.service';
import { DatabaseService } from '../../database/database.service';
import { BoletosService } from '../../boletos/boletos.service';
import { CadastroContratualService } from '../../clientes/cadastro-contratual.service';
import { ConfigService } from '@nestjs/config';
import { SicoobGeradorRemessa } from './geradores/sicoob-gerador';
import { BancoProviderFactory } from '../../boletos/providers/banco-provider.factory';
import { EmpresaService } from '../../empresa/empresa.service';
import { BadRequestException } from '@nestjs/common';
import Database from 'better-sqlite3';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

// â”€â”€â”€ Helpers â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function createInMemoryDb(): Database.Database {
  const db = new Database(':memory:');
  db.exec(`
    CREATE TABLE boletos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      contrato_id INTEGER NOT NULL,
      cliente_id INTEGER NOT NULL,
      numero_boleto TEXT NOT NULL,
      parcela INTEGER NOT NULL,
      nosso_numero TEXT,
      valor_parcela REAL NOT NULL,
      data_vencimento TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'aberto',
      codigo_barras TEXT,
      linha_digitavel TEXT,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE remessas_cnab (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      numero_remessa TEXT NOT NULL,
      numero_remessa_original TEXT,
      codigo_empresa TEXT,
      agencia TEXT,
      conta_corrente TEXT,
      data_remessa TEXT,
      data_geracao TEXT NOT NULL,
      quantidade_boletos INTEGER,
      valor_total REAL,
      arquivo_gerado TEXT,
      conteudo_gerado TEXT,
      status TEXT,
      observacoes TEXT,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE remessa_boletos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      remessa_id INTEGER NOT NULL,
      boleto_id INTEGER NOT NULL
    );
    CREATE TABLE dados_empresa (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nome_empresa TEXT NOT NULL,
      tipo_inscricao TEXT NOT NULL,
      numero_inscricao TEXT NOT NULL,
      agencia TEXT,
      conta_corrente TEXT,
      codigo_transmissao TEXT,
      digito_agencia TEXT,
      digito_conta TEXT,
      carteira TEXT,
      codigo_cooperativa TEXT,
      codigo_cliente TEXT,
      modalidade TEXT
    );
    CREATE TABLE terrenos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      lote TEXT,
      quadra TEXT
    );
    CREATE TABLE contratos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      terreno_id INTEGER,
      quantidade_parcelas INTEGER
    );
  `);
  return db;
}

// â”€â”€â”€ Suite â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

describe('RemessaService', () => {
  let service: RemessaService;
  let db: Database.Database;

  const mockBoletosService = {
    atualizarBoletosVencidos: jest.fn().mockResolvedValue(true),
    findByIds: jest.fn(),
  };

  const mockEmpresaService = {
    findOne: jest.fn(),
  };

  const mockConfigService = {
    get: jest.fn().mockImplementation((key: string, _default: any) => {
      if (key === 'BANCO_CODIGO') return '756'; // Sicoob
      return _default;
    }),
  };

  const mockSicoobGerador = {
    gerarHeaderArquivo: jest.fn().mockReturnValue({}),
    gerarHeaderLote: jest.fn().mockReturnValue({}),
    gerarSegmentoP: jest.fn().mockReturnValue({}),
    gerarSegmentoQ: jest.fn().mockReturnValue({}),
    gerarSegmentoR: jest.fn().mockReturnValue({}),
    gerarSegmentoS: jest.fn().mockReturnValue({}),
    gerarTrailerLote: jest.fn().mockReturnValue({}),
    gerarTrailerArquivo: jest.fn().mockReturnValue({}),
    formatarLinha: jest.fn().mockReturnValue(''.padEnd(240, ' ')),
  };

  const mockProvider = {
    gerarNossoNumero: jest.fn().mockReturnValue('0001-1'),
    calcularCodigoBarras: jest.fn().mockReturnValue('756' + ''.padEnd(41, '0')),
    calcularLinhaDigitavel: jest.fn().mockReturnValue(''.padEnd(47, '0')),
  };

  const mockBancoProviderFactory = {
    getProvider: jest.fn().mockReturnValue(mockProvider),
  };

  const mockCadastroService = {
    findOne: jest.fn().mockResolvedValue({}),
  };

  let tmpDir: string;
  let cwdSpy: jest.SpyInstance;

  beforeEach(async () => {
    // remessas são gravadas em process.cwd()/remessas: isolar numa pasta temporária
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'remessa-spec-'));
    cwdSpy = jest.spyOn(process, 'cwd').mockReturnValue(tmpDir);
    db = createInMemoryDb();
    const mockDbService = { getDb: jest.fn().mockReturnValue(db) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RemessaService,
        { provide: DatabaseService, useValue: mockDbService },
        { provide: BoletosService, useValue: mockBoletosService },
        { provide: CadastroContratualService, useValue: mockCadastroService },
        { provide: ConfigService, useValue: mockConfigService },
        { provide: SicoobGeradorRemessa, useValue: mockSicoobGerador },
        { provide: BancoProviderFactory, useValue: mockBancoProviderFactory },
        { provide: EmpresaService, useValue: mockEmpresaService },
      ],
    }).compile();

    service = module.get<RemessaService>(RemessaService);
  });

  afterEach(() => {
    db.close();
    cwdSpy.mockRestore();
    jest.clearAllMocks();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  describe('gerarRemessa', () => {
    it('deve lanÃ§ar BadRequestException se nenhum boleto for informado', async () => {
      await expect(service.gerarRemessa([])).rejects.toThrow(BadRequestException);
    });

    it('deve lanÃ§ar BadRequestException se dados da empresa nÃ£o forem encontrados', async () => {
      mockBoletosService.findByIds.mockResolvedValue([{ id: 1, status: 'aberto' }]);
      mockEmpresaService.findOne.mockResolvedValue(null);

      await expect(service.gerarRemessa([1])).rejects.toThrow(BadRequestException);
    });

    it('deve gerar arquivo de remessa com sucesso quando dados estÃ£o corretos', async () => {
      const boletoMock = {
        id: 1,
        contrato_id: 10,
        cliente_id: 5,
        valor_parcela: 100.0,
        data_vencimento: '2099-12-31',
        status: 'aberto',
        numero_boleto: 'BOL001',
      };

      const empresaMock = {
        id: 1,
        nome_empresa: 'EMPRESA TESTE',
        tipo_inscricao: '1',
        numero_inscricao: '12345678000199',
        agencia: '0001',
        conta_corrente: '123',
      };

      mockBoletosService.findByIds.mockResolvedValue([boletoMock]);
      mockEmpresaService.findOne.mockResolvedValue(empresaMock);

      const result = await service.gerarRemessa([1]);

      expect(result.remessaId).toBeDefined();
      expect(result.quantidadeBoletos).toBe(1);
      expect(result.numeroRemessa).toMatch(/^REM-/);
      
      // Validar inserÃ§Ã£o no banco simulado
      const remessa = db.prepare('SELECT * FROM remessas_cnab').get() as any;
      expect(remessa.quantidade_boletos).toBe(1);
      expect(remessa.conteudo_gerado).toBeDefined();

      const conteudoArquivo = fs.readFileSync(result.arquivoPath, 'ascii');
      expect(remessa.conteudo_gerado).toBe(conteudoArquivo);
    });

    it('deve filtrar boletos por perÃ­odo (data inicial e final)', async () => {
      const boletos = [
        { id: 1, data_vencimento: '2024-01-01', status: 'aberto', valor_parcela: 10 },
        { id: 2, data_vencimento: '2024-02-01', status: 'aberto', valor_parcela: 20 },
      ];
      mockBoletosService.findByIds.mockResolvedValue(boletos);
      mockEmpresaService.findOne.mockResolvedValue({ nome_empresa: 'T', tipo_inscricao: '1', numero_inscricao: '1' });

      // Filtrar apenas jan/2024
      const result = await service.gerarRemessa([1, 2], '756', '2024-01-01', '2024-01-15');

      expect(result.quantidadeBoletos).toBe(1);
    });

    it('deve lanÃ§ar BadRequestException se filtro de data resultar em zero boletos', async () => {
      mockBoletosService.findByIds.mockResolvedValue([{ id: 1, data_vencimento: '2024-01-01', status: 'aberto' }]);
      mockEmpresaService.findOne.mockResolvedValue({ nome_empresa: 'T', tipo_inscricao: '1', numero_inscricao: '1' });

      await expect(service.gerarRemessa([1], '756', '2025-01-01')).rejects.toThrow(BadRequestException);
    });

    it('deve iniciar sequencial do nosso número em 262 quando não houver histórico', async () => {
      db.prepare(
        `INSERT INTO boletos (
          id, contrato_id, cliente_id, numero_boleto, parcela, nosso_numero, valor_parcela, data_vencimento, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(1, 10, 5, 'BOL001', 1, null, 100, '2099-12-31', 'aberto');

      const boletoMock = {
        id: 1,
        contrato_id: 10,
        cliente_id: 5,
        valor_parcela: 100.0,
        data_vencimento: '2099-12-31',
        status: 'aberto',
        numero_boleto: 'BOL001',
      };

      const empresaMock = {
        id: 1,
        nome_empresa: 'EMPRESA TESTE',
        tipo_inscricao: '1',
        numero_inscricao: '12345678000199',
        agencia: '0001',
        conta_corrente: '123',
      };

      mockBoletosService.findByIds.mockResolvedValue([boletoMock]);
      mockEmpresaService.findOne.mockResolvedValue(empresaMock);
      mockProvider.gerarNossoNumero.mockImplementation((sequencial: number) => `NN-${sequencial}`);

      await service.gerarRemessa([1]);

      expect(mockProvider.gerarNossoNumero).toHaveBeenCalledWith(
        262,
        boletoMock.contrato_id,
        expect.any(Object),
      );

      const boletoAtualizado = db
        .prepare('SELECT nosso_numero FROM boletos WHERE id = ?')
        .get(boletoMock.id) as { nosso_numero: string };
      expect(boletoAtualizado.nosso_numero).toBe('NN-262');
    });

    it('deve continuar sequencial do nosso nÃºmero a partir do maior salvo', async () => {
      // HistÃ³rico existente: sequencial 262 com DV "7" => "00002627"
      db.prepare(
        `INSERT INTO boletos (
          id, contrato_id, cliente_id, numero_boleto, parcela, nosso_numero, valor_parcela, data_vencimento, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(1, 100, 200, 'LEGADO001', 1, '00002627', 50, '2099-01-01', 'aberto');

      db.prepare(
        `INSERT INTO boletos (
          id, contrato_id, cliente_id, numero_boleto, parcela, nosso_numero, valor_parcela, data_vencimento, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(2, 101, 201, 'NOVO001', 1, null, 75, '2099-01-02', 'aberto');

      const boletoMock = {
        id: 2,
        contrato_id: 101,
        cliente_id: 201,
        valor_parcela: 75,
        data_vencimento: '2099-01-02',
        status: 'aberto',
        numero_boleto: 'NOVO001',
      };

      const empresaMock = {
        id: 1,
        nome_empresa: 'EMPRESA TESTE',
        tipo_inscricao: '1',
        numero_inscricao: '12345678000199',
        agencia: '0001',
        conta_corrente: '123',
      };

      mockBoletosService.findByIds.mockResolvedValue([boletoMock]);
      mockEmpresaService.findOne.mockResolvedValue(empresaMock);
      mockProvider.gerarNossoNumero.mockImplementation((sequencial: number) => {
        if (sequencial === 262) {
          return '00002627';
        }
        return `NN-${sequencial}`;
      });

      await service.gerarRemessa([2]);

      expect(mockProvider.gerarNossoNumero).toHaveBeenCalledWith(
        263,
        boletoMock.contrato_id,
        expect.any(Object),
      );

      const boletoAtualizado = db
        .prepare('SELECT nosso_numero FROM boletos WHERE id = ?')
        .get(boletoMock.id) as { nosso_numero: string };
      expect(boletoAtualizado.nosso_numero).toBe('NN-263');
    });
  });
});
