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
  matricula?: string;
  descricao?: string;
  lote?: string;
  quadra?: string;
  area?: number;
  logradouro?: string;
  preco: number;
  custo?: number;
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

    // Validar matrícula única (se fornecida)
    if (createTerrenoDto.matricula) {
      const matriculaExists = db
        .prepare('SELECT id FROM terrenos WHERE matricula = ?')
        .get(createTerrenoDto.matricula);

      if (matriculaExists) {
        throw new ConflictException('Matrícula já cadastrada');
      }
    }

    // Inserir no banco - apenas campos que pertencem ao terreno
    const result = db
      .prepare(
        `INSERT INTO terrenos (
          matricula, descricao, lote, quadra, area, logradouro, preco, custo,
          condicoes_pagamento, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        createTerrenoDto.matricula ?? null,
        createTerrenoDto.descricao ?? null,
        createTerrenoDto.lote ?? null,
        createTerrenoDto.quadra ?? null,
        createTerrenoDto.area ?? null,
        createTerrenoDto.logradouro ?? null,
        createTerrenoDto.preco,
        createTerrenoDto.custo ?? null,
        createTerrenoDto.condicoes_pagamento ?? null,
        createTerrenoDto.status || StatusTerreno.DISPONIVEL,
      );

    // Buscar e retornar terreno criado
    return await this.findOne(result.lastInsertRowid as number);
  }

  async findAll(): Promise<Terreno[]> {
    const db = this.databaseService.getDb();
    const terrenos = db
      .prepare('SELECT * FROM terrenos ORDER BY matricula ASC')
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
    const terrenoAtual = await this.findOne(id);

    const db = this.databaseService.getDb();

    if (updateTerrenoDto.matricula !== undefined) {
      const matriculaExists = db
        .prepare('SELECT id FROM terrenos WHERE matricula = ? AND id != ?')
        .get(updateTerrenoDto.matricula, id);

      if (matriculaExists) {
        throw new ConflictException('Matrícula já cadastrada para outro terreno');
      }
    }

    // Validar transições de status
    if (updateTerrenoDto.status !== undefined) {
      this.validarTransicaoStatus(terrenoAtual.status, updateTerrenoDto.status, id, db);
    }

    // Construir query de atualização dinamicamente
    const fields: string[] = [];
    const values: any[] = [];

    if (updateTerrenoDto.matricula !== undefined) {
      fields.push('matricula = ?');
      values.push(updateTerrenoDto.matricula);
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
    if (updateTerrenoDto.logradouro !== undefined) {
      fields.push('logradouro = ?');
      values.push(updateTerrenoDto.logradouro ?? null);
    }
    if (updateTerrenoDto.preco !== undefined) {
      fields.push('preco = ?');
      values.push(updateTerrenoDto.preco);
    }
    if (updateTerrenoDto.custo !== undefined) {
      fields.push('custo = ?');
      values.push(updateTerrenoDto.custo ?? null);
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
   * Busca terrenos com status "reservado" há mais de 7 dias
   * Baseado na data de atualização (updated_at) do status
   * @returns Lista de terrenos reservados há mais de 7 dias com informações de alerta
   */
  async buscarTerrenosReservadosAlerta(): Promise<
    Array<Terreno & { diasReservado: number }>
  > {
    const db = this.databaseService.getDb();

    // Buscar terrenos reservados há mais de 7 dias
    // SQLite: datetime('now', '-7 days') subtrai 7 dias da data atual
    // Compara updated_at (quando o status foi atualizado para 'reservado') com 7 dias atrás
    const terrenos = db
      .prepare(
        `SELECT 
          *,
          CAST(julianday('now') - julianday(updated_at) AS INTEGER) as diasReservado
        FROM terrenos 
        WHERE status = ? 
          AND updated_at <= datetime('now', '-7 days')
        ORDER BY updated_at ASC`,
      )
      .all(StatusTerreno.RESERVADO) as Array<Terreno & { diasReservado: number }>;

    return terrenos;
  }

  /**
   * Valida transições de status permitidas
   * @param statusAtual Status atual do terreno
   * @param novoStatus Novo status desejado
   * @param terrenoId ID do terreno (para verificar contratos)
   * @param db Instância do banco de dados
   */
  private validarTransicaoStatus(
    statusAtual: StatusTerreno,
    novoStatus: StatusTerreno,
    terrenoId: number,
    db: any,
  ): void {
    // Se não mudou o status, não precisa validar
    if (statusAtual === novoStatus) {
      return;
    }

    // Regras de transição:
    // - DISPONIVEL → pode ir para RESERVADO ou VENDIDO
    // - RESERVADO → pode voltar para DISPONIVEL ou ir para VENDIDO
    // - VENDIDO → NÃO pode mudar (terreno vendido é permanente, a menos que tenha contrato cancelado)

    // Se está tentando mudar de VENDIDO para outro status
    if (statusAtual === StatusTerreno.VENDIDO) {
      // Verificar se tem contratos ativos vinculados
      // Considera apenas contratos com status 'ativo' (contratos deletados não aparecem na query)
      const contratos = db
        .prepare(
          'SELECT id, status FROM contratos WHERE terreno_id = ? AND status = ?',
        )
        .all(terrenoId, 'ativo') as Array<{ id: number; status: string }>;

      if (contratos.length > 0) {
        throw new BadRequestException(
          `Não é possível alterar status de terreno vendido que possui contratos ativos. Status atual: ${statusAtual}`,
        );
      }

      // Se não tem contratos ativos, permite mudança (ex: contrato foi cancelado ou deletado)
    }

    // Se está tentando mudar para VENDIDO de um status que não permite
    if (novoStatus === StatusTerreno.VENDIDO) {
      // VENDIDO só pode ser definido através da criação de contrato (no ContratosService)
      // Mas se o usuário quiser marcar manualmente, permitimos desde que não esteja já vendido
      if (statusAtual === StatusTerreno.VENDIDO) {
        // Já está vendido, não precisa mudar
        return;
      }
      // Permitir mudança para VENDIDO de DISPONIVEL ou RESERVADO
    }

    // Transições permitidas:
    const transicoesPermitidas: Record<StatusTerreno, StatusTerreno[]> = {
      [StatusTerreno.DISPONIVEL]: [
        StatusTerreno.RESERVADO,
        StatusTerreno.VENDIDO,
      ],
      [StatusTerreno.RESERVADO]: [
        StatusTerreno.DISPONIVEL,
        StatusTerreno.VENDIDO,
      ],
      [StatusTerreno.VENDIDO]: [
        // VENDIDO pode voltar para DISPONIVEL apenas se não tiver contratos ativos
        // (já validado acima)
        StatusTerreno.DISPONIVEL,
      ],
    };

    if (!transicoesPermitidas[statusAtual]?.includes(novoStatus)) {
      throw new BadRequestException(
        `Transição de status inválida: não é possível alterar de '${statusAtual}' para '${novoStatus}'`,
      );
    }
  }
}
