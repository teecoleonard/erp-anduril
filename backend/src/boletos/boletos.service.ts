import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { UpdateBoletoDto, StatusBoleto } from './dto/update-boleto.dto';
import { FilterBoletoDto } from './dto/filter-boleto.dto';
import { BancoProviderFactory } from './providers/banco-provider.factory';

export interface Boleto {
  id: number;
  contrato_id: number;
  cliente_id: number;
  cadastro_simplificado_id?: number;
  numero_boleto: string;
  nosso_numero?: string;
  parcela: number;
  valor_parcela: number;
  data_vencimento: string;
  data_pagamento?: string;
  status: StatusBoleto;
  codigo_barras?: string;
  linha_digitavel?: string;
  observacoes?: string;
  created_at: string;
  updated_at: string;
}

@Injectable()
export class BoletosService {
  constructor(
    private readonly databaseService: DatabaseService,
    private readonly bancoProviderFactory: BancoProviderFactory,
  ) {}

  async findAll(filters?: FilterBoletoDto): Promise<Boleto[]> {
    const db = this.databaseService.getDb();
    let query = 'SELECT * FROM boletos WHERE 1=1';
    const params: any[] = [];

    // Aplicar filtros
    if (filters?.status) {
      query += ' AND status = ?';
      params.push(filters.status);
    }

    if (filters?.data_vencimento_inicio) {
      query += ' AND data_vencimento >= ?';
      params.push(filters.data_vencimento_inicio);
    }

    if (filters?.data_vencimento_fim) {
      query += ' AND data_vencimento <= ?';
      params.push(filters.data_vencimento_fim);
    }

    if (filters?.data_pagamento_inicio) {
      query += ' AND data_pagamento >= ?';
      params.push(filters.data_pagamento_inicio);
    }

    if (filters?.data_pagamento_fim) {
      query += ' AND data_pagamento <= ?';
      params.push(filters.data_pagamento_fim);
    }

    query += ' ORDER BY data_vencimento ASC';

    const boletos = db.prepare(query).all(...params) as Boleto[];
    return boletos;
  }

  async findOne(id: number): Promise<Boleto> {
    const db = this.databaseService.getDb();
    const boleto = db
      .prepare('SELECT * FROM boletos WHERE id = ?')
      .get(id) as Boleto | undefined;

    if (!boleto) {
      throw new NotFoundException(`Boleto com ID ${id} não encontrado`);
    }

    return boleto;
  }

  async findByContrato(contratoId: number): Promise<Boleto[]> {
    const db = this.databaseService.getDb();
    const boletos = db
      .prepare('SELECT * FROM boletos WHERE contrato_id = ? ORDER BY parcela ASC')
      .all(contratoId) as Boleto[];

    return boletos;
  }

  async update(id: number, updateBoletoDto: UpdateBoletoDto): Promise<Boleto> {
    // Validar existência
    const boletoAtual = await this.findOne(id);

    const db = this.databaseService.getDb();

    // Validar transições de status
    if (updateBoletoDto.status) {
      this.validarTransicaoStatus(boletoAtual.status, updateBoletoDto.status);
    }

    // Se status mudou para liquidado, definir data_pagamento se não fornecida
    if (
      updateBoletoDto.status === StatusBoleto.LIQUIDADO &&
      !updateBoletoDto.data_pagamento
    ) {
      updateBoletoDto.data_pagamento = new Date()
        .toISOString()
        .split('T')[0];
    }

    // Se status mudou para cancelado ou aberto, limpar data_pagamento
    if (
      updateBoletoDto.status === StatusBoleto.CANCELADO ||
      updateBoletoDto.status === StatusBoleto.ABERTO
    ) {
      if (updateBoletoDto.data_pagamento === undefined) {
        updateBoletoDto.data_pagamento = null as any;
      }
    }

    // Construir query de atualização dinamicamente
    const fields: string[] = [];
    const values: any[] = [];

    if (updateBoletoDto.status !== undefined) {
      fields.push('status = ?');
      values.push(updateBoletoDto.status);
    }

    if (updateBoletoDto.data_pagamento !== undefined) {
      fields.push('data_pagamento = ?');
      values.push(updateBoletoDto.data_pagamento ?? null);
    }

    if (updateBoletoDto.observacoes !== undefined) {
      fields.push('observacoes = ?');
      values.push(updateBoletoDto.observacoes ?? null);
    }

    if (fields.length === 0) {
      throw new BadRequestException('Nenhum campo fornecido para atualização');
    }

    // Atualizar timestamp (CURRENT_TIMESTAMP é função SQL, não precisa de placeholder)
    fields.push('updated_at = CURRENT_TIMESTAMP');

    // Executar atualização (id é passado separadamente para o WHERE)
    db.prepare(`UPDATE boletos SET ${fields.join(', ')} WHERE id = ?`).run(
      ...values,
      id,
    );

    // Retornar boleto atualizado
    return await this.findOne(id);
  }

  async gerarCodigoBarras(id: number): Promise<Boleto> {
    const boleto = await this.findOne(id);
    const provider = this.bancoProviderFactory.getProvider();

    // Gerar nosso_numero se não existir
    if (!boleto.nosso_numero) {
      boleto.nosso_numero = provider.gerarNossoNumero(boleto.id, boleto.contrato_id);
    }

    // Gerar código de barras e linha digitável usando o provider
    const codigoBarras = provider.calcularCodigoBarras(boleto);
    const linhaDigitavel = provider.calcularLinhaDigitavel(codigoBarras);

    // Atualizar no banco
    const db = this.databaseService.getDb();
    db.prepare(
      'UPDATE boletos SET nosso_numero = ?, codigo_barras = ?, linha_digitavel = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
    ).run(boleto.nosso_numero, codigoBarras, linhaDigitavel, id);

    // Retornar boleto atualizado
    return await this.findOne(id);
  }

  /**
   * Valida transições de status permitidas
   */
  private validarTransicaoStatus(
    statusAtual: StatusBoleto,
    novoStatus: StatusBoleto,
  ): void {
    const transicoesPermitidas: Record<StatusBoleto, StatusBoleto[]> = {
      [StatusBoleto.ABERTO]: [
        StatusBoleto.LIQUIDADO,
        StatusBoleto.CANCELADO,
        StatusBoleto.VENCIDO,
      ],
      [StatusBoleto.LIQUIDADO]: [StatusBoleto.CANCELADO],
      [StatusBoleto.CANCELADO]: [],
      [StatusBoleto.VENCIDO]: [StatusBoleto.LIQUIDADO, StatusBoleto.CANCELADO],
    };

    if (!transicoesPermitidas[statusAtual]?.includes(novoStatus)) {
      throw new BadRequestException(
        `Transição de status inválida: não é possível alterar de '${statusAtual}' para '${novoStatus}'`,
      );
    }
  }

}
