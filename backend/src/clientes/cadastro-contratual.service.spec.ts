import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { CadastroContratualService } from './cadastro-contratual.service';
import { DatabaseService } from '../database/database.service';
import { LoggerService } from '../common/logger/logger.service';
import Database from 'better-sqlite3';

describe('CadastroContratualService', () => {
  let service: CadastroContratualService;
  let databaseService: DatabaseService;
  let db: Database.Database;

  // Mock do banco de dados em memória
  beforeEach(async () => {
    // Criar banco de dados em memória para testes
    db = new Database(':memory:');

    // Criar tabelas de teste
    db.exec(`
      CREATE TABLE IF NOT EXISTS cadastro_contratual (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nome_completo TEXT NOT NULL,
        cpf_cnpj TEXT NOT NULL UNIQUE,
        nacionalidade TEXT DEFAULT 'BR',
        estado_civil TEXT,
        profissao TEXT,
        data_de_nascimento TEXT,
        naturalidade TEXT,
        nome_do_pai TEXT,
        nome_da_mae TEXT,
        rg TEXT,
        orgao_emissor TEXT,
        endereco_completo TEXT,
        bairro TEXT,
        cidade TEXT,
        uf TEXT,
        cep TEXT,
        email TEXT,
        telefone TEXT,
        nome_do_conjuge TEXT,
        data_do_casamento TEXT,
        regime_de_bens TEXT,
        livro_do_casamento TEXT,
        folhas TEXT,
        termo_matricula TEXT,
        cartorio_do_casamento TEXT,
        regime_diferente_de_comunhao_parcial TEXT,
        escritura_de_pacto_antenupcial TEXT,
        dados_de_registro_do_pacto TEXT,
        uniao_estavel TEXT,
        dados_da_escritura_publica_de_uniao_estavel TEXT,
        cpf_do_conjuge_companheiro TEXT,
        rg_do_conjuge_companheiro TEXT,
        orgao_emissor_do_conjuge_companheiro TEXT,
        profissao_do_conjuge_companheiro TEXT,
        data_de_nascimento_do_conjuge_companheiro TEXT,
        naturalidade_do_conjuge_companheiro TEXT,
        email_do_conjuge_companheiro TEXT,
        telefone_do_conjuge_companheiro TEXT,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT DEFAULT CURRENT_TIMESTAMP
      );
      
      CREATE TABLE IF NOT EXISTS cadastro_simplificado (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        cadastro_contratual_id INTEGER NOT NULL,
        nome_completo TEXT NOT NULL,
        cpf_cnpj TEXT NOT NULL,
        endereco TEXT,
        bairro TEXT,
        cidade TEXT,
        uf TEXT,
        cep TEXT,
        email1 TEXT,
        telefone1 TEXT,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (cadastro_contratual_id) REFERENCES cadastro_contratual(id) ON DELETE CASCADE
      );
      
      CREATE TABLE IF NOT EXISTS contratos (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        cliente_id INTEGER NOT NULL,
        FOREIGN KEY (cliente_id) REFERENCES cadastro_contratual(id)
      );
    `);

    // Mock do DatabaseService
    const mockDatabaseService = {
      getDb: jest.fn().mockReturnValue(db),
    };

    // Mock do LoggerService
    const mockLoggerService = {
      log: jest.fn(),
      error: jest.fn(),
      warn: jest.fn(),
      debug: jest.fn(),
      verbose: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CadastroContratualService,
        {
          provide: DatabaseService,
          useValue: mockDatabaseService,
        },
        {
          provide: LoggerService,
          useValue: mockLoggerService,
        },
      ],
    }).compile();

    service = module.get<CadastroContratualService>(CadastroContratualService);
    databaseService = module.get<DatabaseService>(DatabaseService);
  });

  afterEach(() => {
    // Fechar banco de dados após cada teste
    db.close();
  });

  describe('create', () => {
    it('deve criar um cadastro contratual com sucesso', async () => {
      const createDto = {
        nome_completo: 'João Silva',
        cpf_cnpj: '11144477735', // CPF válido para teste
        email: 'joao@example.com',
        telefone: '11999999999',
      };

      const result = await service.create(createDto);

      expect(result).toBeDefined();
      expect(result.id).toBeDefined();
      expect(result.nome_completo).toBe(createDto.nome_completo);
      expect(result.cpf_cnpj).toBe(createDto.cpf_cnpj);
      expect(result.email).toBe(createDto.email);
      expect(result.telefone).toBe(createDto.telefone);
      expect(result.created_at).toBeDefined();
    });

    it('deve lançar BadRequestException para CPF inválido quando chamado diretamente', async () => {
      const createDto = {
        nome_completo: 'João Silva',
        cpf_cnpj: '12345678900', // CPF inválido (dígitos verificadores incorretos)
      };

      // Nota: Este teste chama o serviço diretamente, bypassando o ValidationPipe.
      // Em uso normal da API, o ValidationPipe validaria o DTO usando @IsCPFouCNPJ()
      // e lançaria BadRequestException ANTES de chamar o serviço. A validação no serviço
      // é mantida como segurança adicional para casos onde o serviço é chamado diretamente.
      await expect(service.create(createDto)).rejects.toThrow(BadRequestException);
      await expect(service.create(createDto)).rejects.toThrow('CPF inválido');
    });

    it('deve lançar ConflictException para CPF/CNPJ duplicado', async () => {
      const createDto = {
        nome_completo: 'João Silva',
        cpf_cnpj: '11144477735', // CPF válido
      };

      // Criar primeiro cadastro
      await service.create(createDto);

      // Tentar criar segundo cadastro com mesmo CPF
      await expect(service.create(createDto)).rejects.toThrow(ConflictException);
      await expect(service.create(createDto)).rejects.toThrow('CPF/CNPJ já cadastrado');
    });

    it('deve lançar BadRequestException se estado civil for casado sem nome do cônjuge', async () => {
      const createDto = {
        nome_completo: 'Maria Silva',
        cpf_cnpj: '12345678909', // CPF válido (123.456.789-09)
        estado_civil: 'casado',
        // nome_do_conjuge não fornecido
      };

      await expect(service.create(createDto)).rejects.toThrow(BadRequestException);
      await expect(service.create(createDto)).rejects.toThrow(
        'Nome do cônjuge/companheiro é obrigatório',
      );
    });
  });

  describe('findAll', () => {
    it('deve retornar lista vazia quando não há cadastros', async () => {
      const result = await service.findAll();
      expect(result).toEqual([]);
    });

    it('deve retornar todos os cadastros ordenados por nome', async () => {
      // Criar dois cadastros
      await service.create({
        nome_completo: 'Zeca Silva',
        cpf_cnpj: '11144477735',
      });

      await service.create({
        nome_completo: 'Ana Costa',
        cpf_cnpj: '12345678909',
      });

      const result = await service.findAll();

      expect(result).toHaveLength(2);
      expect(result[0].nome_completo).toBe('Ana Costa'); // Ordenado alfabeticamente
      expect(result[1].nome_completo).toBe('Zeca Silva');
    });
  });

  describe('findOne', () => {
    it('deve retornar um cadastro existente', async () => {
      const createDto = {
        nome_completo: 'João Silva',
        cpf_cnpj: '11144477735',
      };

      const created = await service.create(createDto);
      const result = await service.findOne(created.id);

      expect(result).toBeDefined();
      expect(result.id).toBe(created.id);
      expect(result.nome_completo).toBe(createDto.nome_completo);
      expect(result.cpf_cnpj).toBe(createDto.cpf_cnpj);
    });

    it('deve lançar NotFoundException para ID inexistente', async () => {
      await expect(service.findOne(999)).rejects.toThrow(NotFoundException);
      await expect(service.findOne(999)).rejects.toThrow('Cadastro contratual com ID 999 não encontrado');
    });
  });

  describe('update', () => {
    it('deve atualizar um cadastro existente', async () => {
      const createDto = {
        nome_completo: 'João Silva',
        cpf_cnpj: '11144477735',
        email: 'joao@example.com',
      };

      const created = await service.create(createDto);

      const updateDto = {
        nome_completo: 'João Silva Santos',
        email: 'joao.santos@example.com',
      };

      const result = await service.update(created.id, updateDto);

      expect(result.nome_completo).toBe(updateDto.nome_completo);
      expect(result.email).toBe(updateDto.email);
      expect(result.cpf_cnpj).toBe(createDto.cpf_cnpj); // CPF não deve mudar
      expect(result.updated_at).toBeDefined();
    });

    it('deve lançar NotFoundException ao atualizar cadastro inexistente', async () => {
      const updateDto = {
        nome_completo: 'João Silva',
      };

      await expect(service.update(999, updateDto)).rejects.toThrow(NotFoundException);
    });

    it('deve lançar ConflictException ao atualizar CPF/CNPJ para um já existente', async () => {
      // Criar dois cadastros
      const cadastro1 = await service.create({
        nome_completo: 'João Silva',
        cpf_cnpj: '11144477735',
      });

      await service.create({
        nome_completo: 'Maria Costa',
        cpf_cnpj: '12345678909',
      });

      // Tentar atualizar CPF do primeiro para o CPF do segundo
      const updateDto = {
        cpf_cnpj: '12345678909',
      };

      await expect(service.update(cadastro1.id, updateDto)).rejects.toThrow(ConflictException);
      await expect(service.update(cadastro1.id, updateDto)).rejects.toThrow(
        'CPF/CNPJ já cadastrado',
      );
    });
  });

  describe('remove', () => {
    it('deve remover um cadastro existente', async () => {
      const createDto = {
        nome_completo: 'João Silva',
        cpf_cnpj: '11144477735',
      };

      const created = await service.create(createDto);
      await service.remove(created.id);

      // Verificar que foi removido
      await expect(service.findOne(created.id)).rejects.toThrow(NotFoundException);
    });

    it('deve lançar NotFoundException ao remover cadastro inexistente', async () => {
      await expect(service.remove(999)).rejects.toThrow(NotFoundException);
    });
  });
});

