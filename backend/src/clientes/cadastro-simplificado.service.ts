import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { CreateCadastroSimplificadoDto } from './dto/create-cadastro-simplificado.dto';
import { UpdateCadastroSimplificadoDto } from './dto/update-cadastro-simplificado.dto';
import { validarCPFouCNPJ } from '../common/validators/cpf-cnpj.validator';

export interface CadastroSimplificado {
  id: number;
  cadastro_contratual_id: number;
  nome_completo: string;
  cpf_cnpj: string;
  endereco?: string;
  bairro?: string;
  cidade?: string;
  uf?: string;
  cep?: string;
  email1?: string;
  email2?: string;
  telefone1?: string;
  created_at: string;
  updated_at: string;
}

@Injectable()
export class CadastroSimplificadoService {
  constructor(private readonly databaseService: DatabaseService) {}

  async create(createDto: CreateCadastroSimplificadoDto): Promise<CadastroSimplificado> {
    const db = this.databaseService.getDb();

    // Validar que o cadastro contratual existe
    const cadastroContratual = db
      .prepare('SELECT id FROM cadastro_contratual WHERE id = ?')
      .get(createDto.cadastro_contratual_id);

    if (!cadastroContratual) {
      throw new NotFoundException(
        `Cadastro contratual com ID ${createDto.cadastro_contratual_id} não encontrado`,
      );
    }

    // Validar CPF/CNPJ
    // Nota: A validação de CPF/CNPJ é feita pelo ValidationPipe através do decorator @IsCPFouCNPJ()
    // no DTO. O ValidationPipe sempre valida antes de chamar o serviço e lança BadRequestException
    // automaticamente se a validação falhar. Em uso normal da API, CPF/CNPJ inválido nunca chegará
    // aqui. A validação abaixo é mantida apenas como segurança adicional caso o serviço seja
    // chamado diretamente (bypassing o ValidationPipe), mas em produção isso não deve acontecer.
    if (!validarCPFouCNPJ(createDto.cpf_cnpj)) {
      const documentoLimpo = createDto.cpf_cnpj.replace(/\D/g, '');
      const mensagemErro = documentoLimpo.length === 11
        ? 'CPF inválido. Verifique os dígitos verificadores.'
        : documentoLimpo.length === 14
        ? 'CNPJ inválido. Verifique os dígitos verificadores.'
        : 'CPF ou CNPJ inválido. Verifique os dígitos verificadores.';
      throw new BadRequestException(mensagemErro);
    }

    // Verificar se já existe cadastro simplificado para este cadastro contratual
    const existe = db
      .prepare('SELECT id FROM cadastro_simplificado WHERE cadastro_contratual_id = ?')
      .get(createDto.cadastro_contratual_id);

    if (existe) {
      throw new ConflictException(
        'Já existe um cadastro simplificado para este cadastro contratual',
      );
    }

    // Inserir no banco
    const result = db
      .prepare(
        `INSERT INTO cadastro_simplificado (
          cadastro_contratual_id, nome_completo, cpf_cnpj, endereco, bairro,
          cidade, uf, cep, email1, email2, telefone1
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        createDto.cadastro_contratual_id,
        createDto.nome_completo,
        createDto.cpf_cnpj,
        createDto.endereco ?? null,
        createDto.bairro ?? null,
        createDto.cidade ?? null,
        createDto.uf ?? null,
        createDto.cep ?? null,
        createDto.email1 ?? null,
        createDto.email2 ?? null,
        createDto.telefone1 ?? null,
      );

    // Buscar e retornar cadastro simplificado criado
    return await this.findOne(result.lastInsertRowid as number);
  }

  async findAll(): Promise<CadastroSimplificado[]> {
    const db = this.databaseService.getDb();
    const cadastros = db
      .prepare('SELECT * FROM cadastro_simplificado ORDER BY nome_completo ASC')
      .all() as CadastroSimplificado[];

    return cadastros;
  }

  async findOne(id: number): Promise<CadastroSimplificado> {
    const db = this.databaseService.getDb();
    const cadastro = db
      .prepare('SELECT * FROM cadastro_simplificado WHERE id = ?')
      .get(id) as CadastroSimplificado | undefined;

    if (!cadastro) {
      throw new NotFoundException(`Cadastro simplificado com ID ${id} não encontrado`);
    }

    return cadastro;
  }

  async findByCadastroContratualId(
    cadastroContratualId: number,
  ): Promise<CadastroSimplificado | null> {
    const db = this.databaseService.getDb();
    const cadastro = db
      .prepare('SELECT * FROM cadastro_simplificado WHERE cadastro_contratual_id = ?')
      .get(cadastroContratualId) as CadastroSimplificado | undefined;

    return cadastro ?? null;
  }

  async update(
    id: number,
    updateDto: UpdateCadastroSimplificadoDto,
  ): Promise<CadastroSimplificado> {
    // Validar existência
    await this.findOne(id);

    const db = this.databaseService.getDb();

    // Se CPF/CNPJ está sendo atualizado, validar
    // Nota: A validação de CPF/CNPJ é feita pelo ValidationPipe através do decorator @IsCPFouCNPJ()
    // no DTO. O ValidationPipe sempre valida antes de chamar o serviço e lança BadRequestException
    // automaticamente se a validação falhar. Em uso normal da API, CPF/CNPJ inválido nunca chegará
    // aqui. A validação abaixo é mantida apenas como segurança adicional caso o serviço seja
    // chamado diretamente (bypassing o ValidationPipe), mas em produção isso não deve acontecer.
    if (updateDto.cpf_cnpj) {
      if (!validarCPFouCNPJ(updateDto.cpf_cnpj)) {
        const documentoLimpo = updateDto.cpf_cnpj.replace(/\D/g, '');
        const mensagemErro = documentoLimpo.length === 11
          ? 'CPF inválido. Verifique os dígitos verificadores.'
          : documentoLimpo.length === 14
          ? 'CNPJ inválido. Verifique os dígitos verificadores.'
          : 'CPF ou CNPJ inválido. Verifique os dígitos verificadores.';
        throw new BadRequestException(mensagemErro);
      }
    }

    // Construir query de atualização dinamicamente
    const fields: string[] = [];
    const values: any[] = [];

    if (updateDto.nome_completo !== undefined) {
      fields.push('nome_completo = ?');
      values.push(updateDto.nome_completo);
    }
    if (updateDto.cpf_cnpj !== undefined) {
      fields.push('cpf_cnpj = ?');
      values.push(updateDto.cpf_cnpj);
    }
    if (updateDto.endereco !== undefined) {
      fields.push('endereco = ?');
      values.push(updateDto.endereco ?? null);
    }
    if (updateDto.bairro !== undefined) {
      fields.push('bairro = ?');
      values.push(updateDto.bairro ?? null);
    }
    if (updateDto.cidade !== undefined) {
      fields.push('cidade = ?');
      values.push(updateDto.cidade ?? null);
    }
    if (updateDto.uf !== undefined) {
      fields.push('uf = ?');
      values.push(updateDto.uf ?? null);
    }
    if (updateDto.cep !== undefined) {
      fields.push('cep = ?');
      values.push(updateDto.cep ?? null);
    }
    if (updateDto.email1 !== undefined) {
      fields.push('email1 = ?');
      values.push(updateDto.email1 ?? null);
    }
    if (updateDto.email2 !== undefined) {
      fields.push('email2 = ?');
      values.push(updateDto.email2 ?? null);
    }
    if (updateDto.telefone1 !== undefined) {
      fields.push('telefone1 = ?');
      values.push(updateDto.telefone1 ?? null);
    }

    if (fields.length === 0) {
      throw new BadRequestException('Nenhum campo fornecido para atualização');
    }

    // Atualizar timestamp (CURRENT_TIMESTAMP é função SQL, não precisa de placeholder)
    fields.push('updated_at = CURRENT_TIMESTAMP');

    // Executar atualização (id é passado separadamente para o WHERE)
    db.prepare(`UPDATE cadastro_simplificado SET ${fields.join(', ')} WHERE id = ?`).run(
      ...values,
      id,
    );

    // Retornar cadastro atualizado
    return this.findOne(id);
  }

  async remove(id: number): Promise<void> {
    // Validar existência
    await this.findOne(id);

    const db = this.databaseService.getDb();

    // Excluir do banco
    db.prepare('DELETE FROM cadastro_simplificado WHERE id = ?').run(id);
  }
}

