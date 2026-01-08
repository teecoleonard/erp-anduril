import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { CreateTerrenoDto, StatusTerreno } from './dto/create-terreno.dto';
import { UpdateTerrenoDto } from './dto/update-terreno.dto';

export interface Terreno {
  id: number;
  codigo: string;
  descricao?: string;
  lote?: string;
  quadra?: string;
  area?: number;
  valor_bruto: number;
  valor_nominal: number;
  valor_entrada?: number;
  quantidade_parcelas?: number;
  correcao: number;
  condicoes_pagamento?: string;
  status: StatusTerreno;
  created_at: string;
  updated_at: string;
}

@Injectable()
export class TerrenosService {
  constructor(private readonly databaseService: DatabaseService) {}

  async create(createTerrenoDto: CreateTerrenoDto): Promise<Terreno> {
    const db = this.databaseService.getDb();

    // Validar código único
    const codigoExists = db
      .prepare('SELECT id FROM terrenos WHERE codigo = ?')
      .get(createTerrenoDto.codigo);

    if (codigoExists) {
      throw new ConflictException('Código já cadastrado');
    }

    // Validar cálculo de parcelas se fornecido
    if (
      createTerrenoDto.valor_entrada !== undefined &&
      createTerrenoDto.quantidade_parcelas !== undefined
    ) {
      if (createTerrenoDto.valor_entrada >= createTerrenoDto.valor_nominal) {
        throw new BadRequestException(
          'Valor de entrada não pode ser maior ou igual ao valor nominal',
        );
      }
    }

    // Inserir no banco
    const result = db
      .prepare(
        `INSERT INTO terrenos (
          codigo, descricao, lote, quadra, area, valor_bruto, valor_nominal, 
          valor_entrada, quantidade_parcelas, correcao, 
          condicoes_pagamento, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        createTerrenoDto.codigo,
        createTerrenoDto.descricao ?? null,
        createTerrenoDto.lote ?? null,
        createTerrenoDto.quadra ?? null,
        createTerrenoDto.area ?? null,
        createTerrenoDto.valor_bruto,
        createTerrenoDto.valor_nominal,
        createTerrenoDto.valor_entrada ?? null,
        createTerrenoDto.quantidade_parcelas ?? null,
        createTerrenoDto.correcao ?? 0,
        createTerrenoDto.condicoes_pagamento ?? null,
        createTerrenoDto.status || StatusTerreno.DISPONIVEL,
      );

    // Buscar e retornar terreno criado
    return await this.findOne(result.lastInsertRowid as number);
  }

  async findAll(): Promise<Terreno[]> {
    const db = this.databaseService.getDb();
    const terrenos = db
      .prepare('SELECT * FROM terrenos ORDER BY codigo ASC')
      .all() as Terreno[];

    return terrenos;
  }

  async findOne(id: number): Promise<Terreno> {
    const db = this.databaseService.getDb();
    const terreno = db
      .prepare('SELECT * FROM terrenos WHERE id = ?')
      .get(id) as Terreno | undefined;

    if (!terreno) {
      throw new NotFoundException(`Terreno com ID ${id} não encontrado`);
    }

    return terreno;
  }

  async update(
    id: number,
    updateTerrenoDto: UpdateTerrenoDto,
  ): Promise<Terreno> {
    // Validar existência
    await this.findOne(id);

    const db = this.databaseService.getDb();

    if (updateTerrenoDto.codigo) {
      const codigoExists = db
        .prepare('SELECT id FROM terrenos WHERE codigo = ? AND id != ?')
        .get(updateTerrenoDto.codigo, id);

      if (codigoExists) {
        throw new ConflictException('Código já cadastrado para outro terreno');
      }
    }

    // Validar cálculo de parcelas se fornecido
    const terrenoAtual = await this.findOne(id);
    const valorNominal =
      updateTerrenoDto.valor_nominal ?? terrenoAtual.valor_nominal;
    const valorEntrada =
      updateTerrenoDto.valor_entrada ?? terrenoAtual.valor_entrada ?? 0;

    if (
      updateTerrenoDto.valor_entrada !== undefined ||
      updateTerrenoDto.quantidade_parcelas !== undefined
    ) {
      if (valorEntrada >= valorNominal) {
        throw new BadRequestException(
          'Valor de entrada não pode ser maior ou igual ao valor nominal',
        );
      }
    }

    // Construir query de atualização dinamicamente
    const fields: string[] = [];
    const values: any[] = [];

    if (updateTerrenoDto.codigo !== undefined) {
      fields.push('codigo = ?');
      values.push(updateTerrenoDto.codigo);
    }
    if (updateTerrenoDto.descricao !== undefined) {
      fields.push('descricao = ?');
      values.push(updateTerrenoDto.descricao ?? null);
    }
    if (updateTerrenoDto.lote !== undefined) {
      fields.push('lote = ?');
      values.push(updateTerrenoDto.lote ?? null);
    }
    if (updateTerrenoDto.quadra !== undefined) {
      fields.push('quadra = ?');
      values.push(updateTerrenoDto.quadra ?? null);
    }
    if (updateTerrenoDto.area !== undefined) {
      fields.push('area = ?');
      values.push(updateTerrenoDto.area ?? null);
    }
    if (updateTerrenoDto.valor_bruto !== undefined) {
      fields.push('valor_bruto = ?');
      values.push(updateTerrenoDto.valor_bruto);
    }
    if (updateTerrenoDto.valor_nominal !== undefined) {
      fields.push('valor_nominal = ?');
      values.push(updateTerrenoDto.valor_nominal);
    }
    if (updateTerrenoDto.valor_entrada !== undefined) {
      fields.push('valor_entrada = ?');
      values.push(updateTerrenoDto.valor_entrada ?? null);
    }
    if (updateTerrenoDto.quantidade_parcelas !== undefined) {
      fields.push('quantidade_parcelas = ?');
      values.push(updateTerrenoDto.quantidade_parcelas ?? null);
    }
    if (updateTerrenoDto.correcao !== undefined) {
      fields.push('correcao = ?');
      values.push(updateTerrenoDto.correcao);
    }
    if (updateTerrenoDto.condicoes_pagamento !== undefined) {
      fields.push('condicoes_pagamento = ?');
      values.push(updateTerrenoDto.condicoes_pagamento ?? null);
    }
    if (updateTerrenoDto.status !== undefined) {
      fields.push('status = ?');
      values.push(updateTerrenoDto.status);
    }

    if (fields.length === 0) {
      throw new BadRequestException('Nenhum campo fornecido para atualização');
    }

    // Atualizar timestamp (CURRENT_TIMESTAMP é função SQL, não precisa de placeholder)
    fields.push('updated_at = CURRENT_TIMESTAMP');

    // Executar atualização (id é passado separadamente para o WHERE)
    db.prepare(`UPDATE terrenos SET ${fields.join(', ')} WHERE id = ?`).run(
      ...values,
      id,
    );

    // Retornar terreno atualizado
    return this.findOne(id);
  }

  async remove(id: number): Promise<void> {
    // Validar existência
    await this.findOne(id);

    const db = this.databaseService.getDb();

    // Validar se não tem contratos vinculados
    const contratos = db
      .prepare('SELECT id FROM contratos WHERE terreno_id = ?')
      .all(id);

    if (contratos.length > 0) {
      throw new ConflictException(
        'Não é possível excluir terreno com contratos vinculados',
      );
    }

    // Excluir do banco
    db.prepare('DELETE FROM terrenos WHERE id = ?').run(id);
  }

  /**
   * Calcula o valor da parcela baseado em valor_nominal, valor_entrada e quantidade_parcelas
   */
  calcularValorParcela(
    valorNominal: number,
    valorEntrada: number,
    quantidadeParcelas: number,
  ): number {
    if (quantidadeParcelas <= 0) {
      throw new BadRequestException(
        'Quantidade de parcelas deve ser maior que zero',
      );
    }

    if (valorEntrada >= valorNominal) {
      throw new BadRequestException(
        'Valor de entrada não pode ser maior ou igual ao valor nominal',
      );
    }

    return (valorNominal - valorEntrada) / quantidadeParcelas;
  }
}
