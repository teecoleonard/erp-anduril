import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { ClientesService } from '../clientes/clientes.service';
import { TerrenosService } from '../terrenos/terrenos.service';
import { StatusTerreno } from '../terrenos/dto/create-terreno.dto';
import {
  CreateContratoDto,
  StatusContrato,
} from './dto/create-contrato.dto';
import { UpdateContratoDto } from './dto/update-contrato.dto';

export interface Contrato {
  id: number;
  cliente_id: number;
  terreno_id: number;
  numero_contrato: string;
  data_assinatura: string;
  valor_total: number;
  valor_entrada?: number;
  quantidade_parcelas: number;
  valor_parcela: number;
  correcao: number;
  condicoes_pagamento?: string;
  status: StatusContrato;
  created_at: string;
  updated_at: string;
}

@Injectable()
export class ContratosService {
  constructor(
    private readonly databaseService: DatabaseService,
    private readonly clientesService: ClientesService,
    private readonly terrenosService: TerrenosService,
  ) {}

  async create(createContratoDto: CreateContratoDto): Promise<Contrato> {
    const db = this.databaseService.getDb();

    // Validar se cliente existe
    await this.clientesService.findOne(createContratoDto.cliente_id);

    // Validar se terreno existe (sem verificar status ainda - será feito atomicamente)
    await this.terrenosService.findOne(createContratoDto.terreno_id);

    // Validar valor de entrada
    if (
      createContratoDto.valor_entrada !== undefined &&
      createContratoDto.valor_entrada >= createContratoDto.valor_total
    ) {
      throw new BadRequestException(
        'Valor de entrada não pode ser maior ou igual ao valor total',
      );
    }

    // Calcular valor da parcela
    const valorEntrada = createContratoDto.valor_entrada || 0;
    const valorParcela =
      (createContratoDto.valor_total - valorEntrada) /
      createContratoDto.quantidade_parcelas;

    // Usar transação para garantir atomicidade: verificar disponibilidade, gerar número único e atualizar status em uma única operação
    // Usar loop de retry para lidar com race conditions na geração do número de contrato
    const transaction = db.transaction(() => {
      // Tentar atualizar o terreno de DISPONIVEL para VENDIDO atomicamente
      // Se o terreno não estiver DISPONIVEL, nenhuma linha será afetada
      const updateResult = db
        .prepare(
          `UPDATE terrenos 
           SET status = ?, updated_at = CURRENT_TIMESTAMP 
           WHERE id = ? AND status = ?`,
        )
        .run(
          StatusTerreno.VENDIDO,
          createContratoDto.terreno_id,
          StatusTerreno.DISPONIVEL,
        );

      // Se nenhuma linha foi afetada, o terreno não está disponível
      if (updateResult.changes === 0) {
        // Verificar o status atual para retornar mensagem de erro mais informativa
        const terrenoAtual = db
          .prepare('SELECT status FROM terrenos WHERE id = ?')
          .get(createContratoDto.terreno_id) as { status: string } | undefined;

        if (!terrenoAtual) {
          throw new NotFoundException(
            `Terreno com ID ${createContratoDto.terreno_id} não encontrado`,
          );
        }

        throw new BadRequestException(
          `Terreno não está disponível. Status atual: ${terrenoAtual.status}`,
        );
      }

      // Loop de retry para garantir unicidade do número de contrato
      // Mesmo dentro de uma transação, dois processos concorrentes podem gerar o mesmo número
      // Este loop tenta inserir e, se falhar por UNIQUE constraint, gera um novo número
      const maxTentativas = 10;
      let tentativas = 0;
      let contratoId: number | null = null;

      while (tentativas < maxTentativas && contratoId === null) {
        // Gerar número de contrato único DENTRO da transação
        const numeroContrato = this.gerarNumeroContratoSync(db);

        try {
          // Tentar inserir contrato no banco
          const result = db
            .prepare(
              `INSERT INTO contratos (
                cliente_id, terreno_id, numero_contrato, data_assinatura,
                valor_total, valor_entrada, quantidade_parcelas, valor_parcela,
                correcao, condicoes_pagamento, status
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            )
            .run(
              createContratoDto.cliente_id,
              createContratoDto.terreno_id,
              numeroContrato,
              createContratoDto.data_assinatura,
              createContratoDto.valor_total,
              createContratoDto.valor_entrada || null,
              createContratoDto.quantidade_parcelas,
              valorParcela,
              createContratoDto.correcao || 0,
              createContratoDto.condicoes_pagamento || null,
              createContratoDto.status || StatusContrato.ATIVO,
            );

          contratoId = result.lastInsertRowid as number;
        } catch (error: any) {
          // Se falhar por UNIQUE constraint, tentar novamente com novo número
          if (error.code === 'SQLITE_CONSTRAINT_UNIQUE' || error.message?.includes('UNIQUE constraint')) {
            tentativas++;
            // Continuar loop para tentar novamente
            continue;
          }
          // Se for outro erro, propagar
          throw error;
        }
      }

      // Se não conseguiu inserir após todas as tentativas
      if (contratoId === null) {
        throw new BadRequestException(
          'Não foi possível gerar um número de contrato único após múltiplas tentativas. Tente novamente.',
        );
      }

      // Gerar boletos automaticamente dentro da transação
      this.gerarBoletosSync(
        db,
        contratoId,
        createContratoDto.cliente_id,
        createContratoDto.data_assinatura,
        createContratoDto.quantidade_parcelas,
        valorParcela,
      );

      return contratoId;
    });

    // Executar transação
    const contratoId = transaction();

    // Buscar e retornar contrato criado
    return await this.findOne(contratoId);
  }

  async findAll(): Promise<Contrato[]> {
    const db = this.databaseService.getDb();
    const contratos = db
      .prepare('SELECT * FROM contratos ORDER BY data_assinatura DESC')
      .all() as Contrato[];

    return contratos;
  }

  async findOne(id: number): Promise<Contrato> {
    const db = this.databaseService.getDb();
    const contrato = db
      .prepare('SELECT * FROM contratos WHERE id = ?')
      .get(id) as Contrato | undefined;

    if (!contrato) {
      throw new NotFoundException(`Contrato com ID ${id} não encontrado`);
    }

    return contrato;
  }

  async update(
    id: number,
    updateContratoDto: UpdateContratoDto,
  ): Promise<Contrato> {
    // Validar existência
    await this.findOne(id);

    const db = this.databaseService.getDb();

    // Validar cliente se fornecido
    if (updateContratoDto.cliente_id) {
      await this.clientesService.findOne(updateContratoDto.cliente_id);
    }

    // Validar terreno se fornecido
    if (updateContratoDto.terreno_id) {
      await this.terrenosService.findOne(updateContratoDto.terreno_id);
    }

    // Construir query de atualização dinamicamente
    const fields: string[] = [];
    const values: any[] = [];

    if (updateContratoDto.cliente_id !== undefined) {
      fields.push('cliente_id = ?');
      values.push(updateContratoDto.cliente_id);
    }
    if (updateContratoDto.terreno_id !== undefined) {
      fields.push('terreno_id = ?');
      values.push(updateContratoDto.terreno_id);
    }
    if (updateContratoDto.data_assinatura !== undefined) {
      fields.push('data_assinatura = ?');
      values.push(updateContratoDto.data_assinatura);
    }
    if (updateContratoDto.valor_total !== undefined) {
      fields.push('valor_total = ?');
      values.push(updateContratoDto.valor_total);
    }
    if (updateContratoDto.valor_entrada !== undefined) {
      fields.push('valor_entrada = ?');
      values.push(updateContratoDto.valor_entrada || null);
    }
    if (updateContratoDto.quantidade_parcelas !== undefined) {
      fields.push('quantidade_parcelas = ?');
      values.push(updateContratoDto.quantidade_parcelas);
    }
    if (updateContratoDto.correcao !== undefined) {
      fields.push('correcao = ?');
      values.push(updateContratoDto.correcao);
    }
    if (updateContratoDto.condicoes_pagamento !== undefined) {
      fields.push('condicoes_pagamento = ?');
      values.push(updateContratoDto.condicoes_pagamento || null);
    }
    if (updateContratoDto.status !== undefined) {
      fields.push('status = ?');
      values.push(updateContratoDto.status);
    }

    // Recalcular valor_parcela se valor_total, valor_entrada ou quantidade_parcelas mudaram
    if (
      updateContratoDto.valor_total !== undefined ||
      updateContratoDto.valor_entrada !== undefined ||
      updateContratoDto.quantidade_parcelas !== undefined
    ) {
      const contratoAtual = await this.findOne(id);
      const valorTotal =
        updateContratoDto.valor_total ?? contratoAtual.valor_total;
      const valorEntrada =
        updateContratoDto.valor_entrada ?? contratoAtual.valor_entrada ?? 0;
      const quantidadeParcelas =
        updateContratoDto.quantidade_parcelas ??
        contratoAtual.quantidade_parcelas;

      if (valorEntrada >= valorTotal) {
        throw new BadRequestException(
          'Valor de entrada não pode ser maior ou igual ao valor total',
        );
      }

      const novoValorParcela = (valorTotal - valorEntrada) / quantidadeParcelas;
      fields.push('valor_parcela = ?');
      values.push(novoValorParcela);
    }

    if (fields.length === 0) {
      throw new BadRequestException('Nenhum campo fornecido para atualização');
    }

    // Atualizar timestamp (sem placeholder)
    fields.push('updated_at = CURRENT_TIMESTAMP');

    // Executar atualização (id é passado separadamente para o WHERE)
    db.prepare(`UPDATE contratos SET ${fields.join(', ')} WHERE id = ?`).run(
      ...values,
      id,
    );

    // Retornar contrato atualizado
    return this.findOne(id);
  }

  async remove(id: number): Promise<void> {
    // Validar existência
    await this.findOne(id);

    const db = this.databaseService.getDb();

    // Validar se não tem boletos vinculados (ou permitir exclusão em cascata)
    // Como há ON DELETE CASCADE, os boletos serão excluídos automaticamente
    // Mas podemos verificar se há boletos liquidados antes de permitir exclusão

    const boletosLiquidados = db
      .prepare(
        'SELECT COUNT(*) as count FROM boletos WHERE contrato_id = ? AND status = ?',
      )
      .get(id, 'liquidado') as { count: number };

    if (boletosLiquidados.count > 0) {
      throw new ConflictException(
        'Não é possível excluir contrato com boletos liquidados',
      );
    }

    // Excluir do banco (boletos serão excluídos em cascata)
    db.prepare('DELETE FROM contratos WHERE id = ?').run(id);
  }

  /**
   * Gera número de contrato único baseado em timestamp + sequencial
   * Versão pública que cria sua própria transação
   * Usa transação para evitar race conditions em requisições concorrentes
   */
  private gerarNumeroContrato(): string {
    const db = this.databaseService.getDb();
    
    // Usar transação para garantir atomicidade na geração do número
    const transaction = db.transaction(() => {
      return this.gerarNumeroContratoSync(db);
    });

    // Executar transação e retornar número gerado
    return transaction();
  }

  /**
   * Gera número de contrato único baseado em timestamp + sequencial
   * Versão síncrona que usa o db passado (deve ser chamada dentro de uma transação)
   * 
   * @param db - Instância do banco de dados (deve estar dentro de uma transação)
   * @returns Número de contrato único no formato ANO-TIMESTAMP-SEQUENCIAL
   */
  private gerarNumeroContratoSync(db: any): string {
    const ano = new Date().getFullYear();
    
    // Buscar último número sequencial do ano dentro da transação
    const ultimoContrato = db
      .prepare(
        "SELECT numero_contrato FROM contratos WHERE numero_contrato LIKE ? ORDER BY numero_contrato DESC LIMIT 1",
      )
      .get(`${ano}-%`) as { numero_contrato: string } | undefined;

    let sequencial = 1;
    if (ultimoContrato) {
      const partes = ultimoContrato.numero_contrato.split('-');
      if (partes.length >= 3) {
        const ultimoSequencial = parseInt(partes[partes.length - 1], 10);
        if (!isNaN(ultimoSequencial)) {
          sequencial = ultimoSequencial + 1;
        }
      }
    }

    // Gerar número único usando timestamp + sequencial
    // Timestamp garante unicidade mesmo em requisições concorrentes
    const timestamp = Date.now().toString().slice(-8); // Últimos 8 dígitos para maior unicidade
    
    // Loop para garantir unicidade (máximo 100 tentativas para evitar loop infinito)
    let tentativas = 0;
    const maxTentativas = 100;
    
    while (tentativas < maxTentativas) {
      const numeroContrato = `${ano}-${timestamp}-${sequencial.toString().padStart(4, '0')}`;

      // Verificar se o número já existe (proteção adicional)
      const existe = db
        .prepare('SELECT id FROM contratos WHERE numero_contrato = ?')
        .get(numeroContrato);

      if (!existe) {
        // Número único encontrado, retornar
        return numeroContrato;
      }

      // Se existir, incrementar sequencial e tentar novamente
      sequencial++;
      tentativas++;
    }

    // Se chegou aqui, não conseguiu gerar número único após muitas tentativas
    // Usar timestamp atualizado como fallback para garantir unicidade
    const timestampFallback = Date.now().toString().slice(-8);
    return `${ano}-${timestampFallback}-${sequencial.toString().padStart(4, '0')}`;
  }

  /**
   * Gera boletos automaticamente para um contrato
   */
  private async gerarBoletos(
    contratoId: number,
    clienteId: number,
    dataAssinatura: string,
    quantidadeParcelas: number,
    valorParcela: number,
  ): Promise<void> {
    const db = this.databaseService.getDb();
    this.gerarBoletosSync(db, contratoId, clienteId, dataAssinatura, quantidadeParcelas, valorParcela);
  }

  /**
   * Versão síncrona de gerarBoletos para uso dentro de transações
   */
  private gerarBoletosSync(
    db: ReturnType<typeof this.databaseService.getDb>,
    contratoId: number,
    clienteId: number,
    dataAssinatura: string,
    quantidadeParcelas: number,
    valorParcela: number,
  ): void {
    const dataBase = new Date(dataAssinatura);
    const diaBase = dataBase.getDate(); // Dia do mês da data de assinatura

    for (let parcela = 1; parcela <= quantidadeParcelas; parcela++) {
      // Calcular data de vencimento (mensal a partir da data de assinatura)
      // Usar uma abordagem segura que evita overflow de datas
      const dataVencimento = new Date(dataBase);

      // Adicionar meses de forma segura
      const mesAlvo = dataVencimento.getMonth() + parcela;
      const anoAlvo = dataVencimento.getFullYear() + Math.floor(mesAlvo / 12);
      const mesFinal = mesAlvo % 12;

      // Criar data no primeiro dia do mês alvo
      dataVencimento.setFullYear(anoAlvo, mesFinal, 1);

      // Obter o último dia do mês alvo
      const ultimoDiaDoMes = new Date(anoAlvo, mesFinal + 1, 0).getDate();

      // Usar o dia base, mas se não existir no mês alvo, usar o último dia do mês
      const diaFinal = Math.min(diaBase, ultimoDiaDoMes);

      dataVencimento.setDate(diaFinal);

      // Gerar número de boleto único
      const numeroBoleto = this.gerarNumeroBoleto(contratoId, parcela);

      // Inserir boleto
      db.prepare(
        `INSERT INTO boletos (
          contrato_id, cliente_id, numero_boleto, parcela,
          valor_parcela, data_vencimento, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        contratoId,
        clienteId,
        numeroBoleto,
        parcela,
        valorParcela,
        dataVencimento.toISOString().split('T')[0],
        'aberto',
      );
    }
  }

  /**
   * Gera número de boleto único
   */
  private gerarNumeroBoleto(contratoId: number, parcela: number): string {
    const timestamp = Date.now().toString().slice(-8);
    return `BOL-${contratoId}-${parcela.toString().padStart(3, '0')}-${timestamp}`;
  }
}
