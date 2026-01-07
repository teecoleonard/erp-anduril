import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { CreateClienteDto } from './dto/create-cliente.dto';
import { UpdateClienteDto } from './dto/update-cliente.dto';
import { validarCPF } from '../common/validators/cpf-cnpj.validator';

export interface Cliente {
  id: number;
  nome: string;
  cpf: string;
  email?: string;
  telefone?: string;
  endereco?: string;
  cidade?: string;
  estado?: string;
  cep?: string;
  created_at: string;
  updated_at: string;
}

@Injectable()
export class ClientesService {
  constructor(private readonly databaseService: DatabaseService) {}

  async create(createClienteDto: CreateClienteDto): Promise<Cliente> {
    const db = this.databaseService.getDb();

    // Validar CPF (formato e dígitos verificadores)
    // Nota: A validação de formato já é feita pelo DTO, mas validamos novamente aqui
    // para garantir que mesmo se o DTO passar, o service também valida
    if (!validarCPF(createClienteDto.cpf)) {
      throw new BadRequestException('CPF inválido. Verifique os dígitos verificadores.');
    }

    // Validar CPF duplicado
    const cpfExists = db
      .prepare('SELECT id FROM clientes WHERE cpf = ?')
      .get(createClienteDto.cpf);

    if (cpfExists) {
      throw new ConflictException('CPF já cadastrado');
    }

    // Inserir no banco
    const result = db
      .prepare(
        `INSERT INTO clientes (nome, cpf, email, telefone, endereco, cidade, estado, cep)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        createClienteDto.nome,
        createClienteDto.cpf,
        createClienteDto.email || null,
        createClienteDto.telefone || null,
        createClienteDto.endereco || null,
        createClienteDto.cidade || null,
        createClienteDto.estado || null,
        createClienteDto.cep || null,
      );

    // Buscar e retornar cliente criado
    return await this.findOne(result.lastInsertRowid as number);
  }

  async findAll(): Promise<Cliente[]> {
    const db = this.databaseService.getDb();
    const clientes = db
      .prepare('SELECT * FROM clientes ORDER BY nome ASC')
      .all() as Cliente[];

    return clientes;
  }

  async findOne(id: number): Promise<Cliente> {
    const db = this.databaseService.getDb();
    const cliente = db
      .prepare('SELECT * FROM clientes WHERE id = ?')
      .get(id) as Cliente | undefined;

    if (!cliente) {
      throw new NotFoundException(`Cliente com ID ${id} não encontrado`);
    }

    return cliente;
  }

  async update(id: number, updateClienteDto: UpdateClienteDto): Promise<Cliente> {
    // Validar existência
    await this.findOne(id);

    const db = this.databaseService.getDb();

    // Se CPF está sendo atualizado, validar formato e dígitos verificadores
    if (updateClienteDto.cpf) {
      if (!validarCPF(updateClienteDto.cpf)) {
        throw new BadRequestException('CPF inválido. Verifique os dígitos verificadores.');
      }

      // Validar CPF duplicado
      const cpfExists = db
        .prepare('SELECT id FROM clientes WHERE cpf = ? AND id != ?')
        .get(updateClienteDto.cpf, id);

      if (cpfExists) {
        throw new ConflictException('CPF já cadastrado para outro cliente');
      }
    }

    // Construir query de atualização dinamicamente
    const fields: string[] = [];
    const values: any[] = [];

    if (updateClienteDto.nome !== undefined) {
      fields.push('nome = ?');
      values.push(updateClienteDto.nome);
    }
    if (updateClienteDto.cpf !== undefined) {
      fields.push('cpf = ?');
      values.push(updateClienteDto.cpf);
    }
    if (updateClienteDto.email !== undefined) {
      fields.push('email = ?');
      values.push(updateClienteDto.email || null);
    }
    if (updateClienteDto.telefone !== undefined) {
      fields.push('telefone = ?');
      values.push(updateClienteDto.telefone || null);
    }
    if (updateClienteDto.endereco !== undefined) {
      fields.push('endereco = ?');
      values.push(updateClienteDto.endereco || null);
    }
    if (updateClienteDto.cidade !== undefined) {
      fields.push('cidade = ?');
      values.push(updateClienteDto.cidade || null);
    }
    if (updateClienteDto.estado !== undefined) {
      fields.push('estado = ?');
      values.push(updateClienteDto.estado || null);
    }
    if (updateClienteDto.cep !== undefined) {
      fields.push('cep = ?');
      values.push(updateClienteDto.cep || null);
    }

    if (fields.length === 0) {
      throw new BadRequestException('Nenhum campo fornecido para atualização');
    }

    // Atualizar timestamp (sem placeholder)
    fields.push('updated_at = CURRENT_TIMESTAMP');

    // Executar atualização (id é passado separadamente para o WHERE)
    db.prepare(`UPDATE clientes SET ${fields.join(', ')} WHERE id = ?`).run(
      ...values,
      id,
    );

    // Retornar cliente atualizado
    return this.findOne(id);
  }

  async remove(id: number): Promise<void> {
    // Validar existência
    await this.findOne(id);

    const db = this.databaseService.getDb();

    // Validar se não tem contratos vinculados
    const contratos = db
      .prepare('SELECT id FROM contratos WHERE cliente_id = ?')
      .all(id);

    if (contratos.length > 0) {
      throw new ConflictException(
        'Não é possível excluir cliente com contratos vinculados',
      );
    }

    // Excluir do banco
    db.prepare('DELETE FROM clientes WHERE id = ?').run(id);
  }
}
