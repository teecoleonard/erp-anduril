import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { CadastroContratualService } from '../clientes/cadastro-contratual.service';
import { TerrenosService } from '../terrenos/terrenos.service';
import { BoletosService } from '../boletos/boletos.service';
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
  cliente_nome?: string; // Buscado via JOIN com cadastro_contratual (não está na tabela)
  cpf_cnpj?: string; // Buscado via JOIN com cadastro_contratual.cpf_cnpj (não está na tabela)
  numero_contrato: string;
  data_assinatura: string;
  saldo_financiado: number;
  valor_parcela: number;
  corretor?: string;
  taxa: number;
  valor_entrada?: number;
  prazo: number;
  prazo_nominal: number;
  data_vencimento?: string;
  primeira_parcela?: number;
  saldo_devedor: number;
  valor_total: number;
  quantidade_parcelas: number;
  indice_de_reajuste?: number;
  data_do_ultimo_reajuste?: string;
  contrato_especial?: boolean;
  status: StatusContrato;
  created_at: string;
  updated_at: string;
  dia_do_vencimento?: number; // Dia escolhido pelo cliente para vencimento dos boletos
}

@Injectable()
export class ContratosService {
  constructor(
    private readonly databaseService: DatabaseService,
    private readonly cadastroContratualService: CadastroContratualService,
    private readonly terrenosService: TerrenosService,
    private readonly boletosService: BoletosService,
  ) {}

  async create(createContratoDto: CreateContratoDto): Promise<Contrato> {
    const db = this.databaseService.getDb();

    // Validar se cliente existe (CPF será buscado via JOIN quando necessário)
    const cliente = await this.cadastroContratualService.findOne(createContratoDto.cliente_id);

    // Validar se terreno existe (sem verificar status ainda - será feito atomicamente)
    await this.terrenosService.findOne(createContratoDto.terreno_id);

    // Validar unicidade do número de contrato
    const contratoExistente = db
      .prepare('SELECT id FROM contratos WHERE numero_contrato = ?')
      .get(createContratoDto.numero_contrato) as { id: number } | undefined;

    if (contratoExistente) {
      throw new ConflictException(
        `Já existe um contrato com o número ${createContratoDto.numero_contrato}`,
      );
    }

    // Validar valor de entrada
    if (
      createContratoDto.valor_entrada !== undefined &&
      createContratoDto.valor_entrada >= createContratoDto.valor_total
    ) {
      throw new BadRequestException(
        'Valor de entrada não pode ser maior ou igual ao valor total',
      );
    }

    // Calcular valores
    const valorEntrada = createContratoDto.valor_entrada || 0;
    const saldoFinanciado = createContratoDto.valor_total - valorEntrada;
    // Arredondar valor_parcela para 2 casas decimais (moeda)
    const valorParcela = Math.round((saldoFinanciado / createContratoDto.quantidade_parcelas) * 100) / 100;
    const prazo = createContratoDto.prazo || createContratoDto.quantidade_parcelas;
    const primeiraParcela = createContratoDto.primeira_parcela ?? valorParcela;
    const taxa = createContratoDto.taxa || 0;
    const diaDoVencimento = createContratoDto.dia_do_vencimento; // Será aplicado nos boletos gerados
    // data_assinatura pode ser fornecida ou usa a data atual
    const dataAssinatura = createContratoDto.data_assinatura || new Date().toISOString().split('T')[0];

    // Usar transação para garantir atomicidade: verificar disponibilidade e atualizar status em uma única operação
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

      // Inserir contrato no banco
      // saldo_devedor inicialmente = saldo_financiado
      // prazo_nominal inicialmente = quantidade_parcelas
      const result = db
        .prepare(
          `INSERT INTO contratos (
            cliente_id, terreno_id, numero_contrato, data_assinatura,
            saldo_financiado, valor_parcela, corretor, taxa, valor_entrada,
            prazo, prazo_nominal, data_vencimento, primeira_parcela, saldo_devedor,
            valor_total, quantidade_parcelas, contrato_especial, dia_do_vencimento, status
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(
          createContratoDto.cliente_id,
          createContratoDto.terreno_id,
          createContratoDto.numero_contrato,
          dataAssinatura,
          saldoFinanciado,
          valorParcela,
          createContratoDto.corretor ?? null,
          taxa,
          valorEntrada ?? null,
          prazo,
          createContratoDto.quantidade_parcelas, // prazo_nominal inicial = quantidade_parcelas
          createContratoDto.data_vencimento ?? null,
          primeiraParcela,
          saldoFinanciado, // saldo_devedor inicial = saldo_financiado
          createContratoDto.valor_total,
          createContratoDto.quantidade_parcelas,
          createContratoDto.contrato_especial ? 1 : 0,
          createContratoDto.dia_do_vencimento,
          createContratoDto.status || StatusContrato.ATIVO,
        );

      const contratoId = result.lastInsertRowid as number;

      // Boletos não são mais gerados automaticamente
      // Devem ser gerados manualmente através da interface de boletos

      return contratoId;
    });

    // Executar transação
    const contratoId = transaction();

    // Buscar e retornar contrato criado
    return await this.findOne(contratoId);
  }

  async findAll(): Promise<Contrato[]> {
    const db = this.databaseService.getDb();
    
    // Atualizar status baseado em datas de vencimento
    await this.atualizarStatusPorDataVencimento();
    
    // Atualizar status para inadimplente se houver boletos vencidos há mais de 7 dias
    // IMPORTANTE: Fazer ANTES de buscar a lista para garantir que os dados retornados estejam atualizados
    await this.atualizarStatusInadimplente();

    // Buscar contratos após atualização do status para garantir dados atualizados
    const contratos = db
      .prepare(
        `SELECT 
          c.id, c.cliente_id, c.terreno_id, c.numero_contrato, c.data_assinatura,
          c.valor_total, c.valor_entrada, c.saldo_financiado, c.valor_parcela,
          c.corretor, c.taxa, c.prazo, c.prazo_nominal, c.data_vencimento,
          c.primeira_parcela, c.saldo_devedor, c.quantidade_parcelas, c.status,
          c.indice_de_reajuste, c.data_do_ultimo_reajuste, c.contrato_especial,
          c.dia_do_vencimento,          
          c.created_at, c.updated_at,
          cc.nome_completo as cliente_nome,
          cc.cpf_cnpj
        FROM contratos c
        INNER JOIN cadastro_contratual cc ON c.cliente_id = cc.id
        ORDER BY c.data_assinatura DESC`,
      )
      .all() as Contrato[];

    return contratos;
  }

  /**
   * Atualiza status dos contratos baseado na data de vencimento
   * - Status 'a_vencer': quando faltam 30 dias ou menos até a data_vencimento
   * - Status 'vencido': quando a data_vencimento já passou
   */
  async atualizarStatusPorDataVencimento(): Promise<void> {
    const db = this.databaseService.getDb();
    const hoje = new Date();
    const hojeStr = hoje.toISOString().split('T')[0]; // YYYY-MM-DD
    
    // Calcular data limite (30 dias a partir de hoje)
    const data30diasFutura = new Date(hoje);
    data30diasFutura.setDate(data30diasFutura.getDate() + 30);
    const data30diasStr = data30diasFutura.toISOString().split('T')[0];

    // Atualizar para 'vencido' - data_vencimento já passou e status não é finalizado/cancelado
    db.prepare(
      `UPDATE contratos 
       SET status = ?, updated_at = CURRENT_TIMESTAMP 
       WHERE data_vencimento < ? 
         AND status NOT IN (?, ?, ?)`,
    ).run(StatusContrato.VENCIDO, hojeStr, StatusContrato.FINALIZADO, StatusContrato.CANCELADO, StatusContrato.INADIMPLENTE);

    // Atualizar para 'a_vencer' - faltam 30 dias ou menos e ainda não venceu
    db.prepare(
      `UPDATE contratos 
       SET status = ?, updated_at = CURRENT_TIMESTAMP 
       WHERE data_vencimento >= ? 
         AND data_vencimento <= ? 
         AND status NOT IN (?, ?, ?, ?)`,
    ).run(StatusContrato.A_VENCER, hojeStr, data30diasStr, StatusContrato.FINALIZADO, StatusContrato.CANCELADO, StatusContrato.INADIMPLENTE, StatusContrato.VENCIDO);
  }

  /**
   * Atualiza status dos contratos para 'inadimplente' quando há boletos vencidos há mais de 7 dias
   * IMPORTANTE: Primeiro atualiza o status dos boletos vencidos, depois verifica contratos inadimplentes
   */
  async atualizarStatusInadimplente(): Promise<void> {
    const db = this.databaseService.getDb();
    const hoje = new Date();
    const hojeStr = hoje.toISOString().split('T')[0]; // YYYY-MM-DD
    const dataLimite = new Date(hoje);
    dataLimite.setDate(dataLimite.getDate() - 7); // 7 dias atrás
    const dataLimiteStr = dataLimite.toISOString().split('T')[0];

    // PRIMEIRO: Atualizar status de boletos abertos que já venceram para 'vencido'
    // Isso garante que o status dos boletos esteja correto antes de verificar inadimplência
    db.prepare(
      `UPDATE boletos 
       SET status = 'vencido', updated_at = CURRENT_TIMESTAMP 
       WHERE status = 'aberto' 
         AND data_vencimento < ?`,
    ).run(hojeStr);

    // DEPOIS: Buscar contratos com boletos vencidos há mais de 7 dias e status diferente de inadimplente
    // Verifica diretamente a data de vencimento (mais robusto que verificar apenas status='vencido')
    const contratosInadimplentes = db
      .prepare(
        `SELECT DISTINCT c.id
        FROM contratos c
        INNER JOIN boletos b ON c.id = b.contrato_id
        WHERE b.data_vencimento < ?
          AND b.status IN ('aberto', 'vencido')
          AND c.status != 'inadimplente'
          AND c.status != 'cancelado'
          AND c.status != 'finalizado'`,
      )
      .all(dataLimiteStr) as { id: number }[];

    // Atualizar status para inadimplente
    for (const contrato of contratosInadimplentes) {
      db.prepare('UPDATE contratos SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(
        StatusContrato.INADIMPLENTE,
        contrato.id,
      );
    }
  }

  async findOne(id: number): Promise<Contrato> {
    const db = this.databaseService.getDb();
    
    // Atualizar status baseado em datas de vencimento
    await this.atualizarStatusPorDataVencimento();
    
    const contrato = db
      .prepare(
        `SELECT 
          c.id, c.cliente_id, c.terreno_id, c.numero_contrato, c.data_assinatura,
          c.valor_total, c.valor_entrada, c.saldo_financiado, c.valor_parcela,
          c.corretor, c.taxa, c.prazo, c.prazo_nominal, c.data_vencimento,
          c.primeira_parcela, c.saldo_devedor, c.quantidade_parcelas, c.status,
          c.indice_de_reajuste, c.data_do_ultimo_reajuste, c.contrato_especial,
          c.created_at, c.updated_at,
          c.dia_do_vencimento,
          cc.nome_completo as cliente_nome,
          cc.cpf_cnpj
        FROM contratos c
        INNER JOIN cadastro_contratual cc ON c.cliente_id = cc.id
        WHERE c.id = ?`,
      )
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
    const db = this.databaseService.getDb();

    // Buscar contrato atual para validar existência e verificar valores originais
    const contratoAtual = await this.findOne(id);

    // Validar que cliente_id e terreno_id não podem ser alterados após criação
    // Esses campos são imutáveis pois definem a identidade fundamental do contrato
    if (updateContratoDto.cliente_id !== undefined && updateContratoDto.cliente_id !== contratoAtual.cliente_id) {
      throw new BadRequestException(
        'O cliente associado ao contrato não pode ser alterado após a criação.',
      );
    }

    if (updateContratoDto.terreno_id !== undefined && updateContratoDto.terreno_id !== contratoAtual.terreno_id) {
      throw new BadRequestException(
        'O terreno associado ao contrato não pode ser alterado após a criação.',
      );
    }

    // Validar que os IDs referenciados ainda existem (integridade referencial)
    // Isso fornece melhor UX do que depender apenas de constraints do banco
    await this.cadastroContratualService.findOne(contratoAtual.cliente_id);
    await this.terrenosService.findOne(contratoAtual.terreno_id);

    // Construir query de atualização dinamicamente
    const fields: string[] = [];
    const values: any[] = [];

    // NOTA: cliente_id e terreno_id são ignorados se fornecidos (já validados acima)
    // Isso garante que mesmo que sejam enviados com os mesmos valores, não causem problemas
    
    if (updateContratoDto.valor_total !== undefined) {
      fields.push('valor_total = ?');
      values.push(updateContratoDto.valor_total);
    }
    
    if (updateContratoDto.valor_entrada !== undefined) {
      fields.push('valor_entrada = ?');
      values.push(updateContratoDto.valor_entrada ?? null);
    }
    
    if (updateContratoDto.quantidade_parcelas !== undefined) {
      fields.push('quantidade_parcelas = ?');
      values.push(updateContratoDto.quantidade_parcelas);
    }
    
    if (updateContratoDto.taxa !== undefined) {
      fields.push('taxa = ?');
      values.push(updateContratoDto.taxa);
    }
    
    if (updateContratoDto.corretor !== undefined) {
      fields.push('corretor = ?');
      values.push(updateContratoDto.corretor ?? null);
    }
    
    if (updateContratoDto.prazo !== undefined) {
      fields.push('prazo = ?');
      values.push(updateContratoDto.prazo);
    }
    
    if (updateContratoDto.data_vencimento !== undefined) {
      fields.push('data_vencimento = ?');
      values.push(updateContratoDto.data_vencimento ?? null);
    }
    
    if (updateContratoDto.primeira_parcela !== undefined) {
      fields.push('primeira_parcela = ?');
      values.push(updateContratoDto.primeira_parcela ?? null);
    }

    if (updateContratoDto.dia_do_vencimento !== undefined) {
      // Valida se dia é entre 1 a 31
      if (updateContratoDto.dia_do_vencimento < 1 || updateContratoDto.dia_do_vencimento > 31) {
        throw new BadRequestException('O dia do vencimento deve ser um valor entre 1 e 31.');
      }
      fields.push('dia_do_vencimento = ?');
      values.push(updateContratoDto.dia_do_vencimento);
    }
    
    if (updateContratoDto.status !== undefined) {
      fields.push('status = ?');
      values.push(updateContratoDto.status);
      
      // Se o status está sendo mudado para CANCELADO, liberar o terreno
      if (updateContratoDto.status === StatusContrato.CANCELADO) {
        db.prepare(
          `UPDATE terrenos 
           SET status = ?, updated_at = CURRENT_TIMESTAMP 
           WHERE id = ?`,
        ).run('disponivel', contratoAtual.terreno_id);
      }
    }

    // Recalcular campos derivados se valor_total, valor_entrada ou quantidade_parcelas mudaram
    if (
      updateContratoDto.valor_total !== undefined ||
      updateContratoDto.valor_entrada !== undefined ||
      updateContratoDto.quantidade_parcelas !== undefined
    ) {
      // Usar contratoAtual já buscado anteriormente (evita chamada duplicada)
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

      const saldoFinanciado = valorTotal - valorEntrada;
      // Arredondar valor_parcela para 2 casas decimais (moeda)
      const novoValorParcela = Math.round((saldoFinanciado / quantidadeParcelas) * 100) / 100;
      const saldoFinanciadoAnterior = contratoAtual.saldo_financiado;
      const saldoDevedorAtual = contratoAtual.saldo_devedor;
      
      fields.push('saldo_financiado = ?');
      values.push(saldoFinanciado);
      fields.push('valor_parcela = ?');
      values.push(novoValorParcela);
      
      // NÃO resetar saldo_devedor para saldo_financiado quando valores financeiros mudam
      // O saldo_devedor deve refletir o saldo restante após pagamentos
      // Apenas ajustar proporcionalmente se o saldo_financiado mudou
      if (saldoFinanciadoAnterior !== saldoFinanciado) {
        const diferencaSaldoFinanciado = saldoFinanciado - saldoFinanciadoAnterior;
        
        // Se ainda há saldo devedor, ajustar pela diferença
        if (saldoDevedorAtual > 0 && saldoFinanciadoAnterior > 0) {
          const novoSaldoDevedor = Math.max(0, saldoDevedorAtual + diferencaSaldoFinanciado);
          fields.push('saldo_devedor = ?');
          values.push(novoSaldoDevedor);
        }
        // Se estava totalmente pago (saldo_devedor = 0) e o saldo_financiado aumentou,
        // o novo saldo_devedor será apenas a diferença
        else if (saldoDevedorAtual === 0 && diferencaSaldoFinanciado > 0) {
          fields.push('saldo_devedor = ?');
          values.push(diferencaSaldoFinanciado);
        }
        // Se o saldo_financiado diminuiu e estava totalmente pago, manter saldo_devedor = 0
        // (não fazer nada, não atualizar o campo)
      }
      // Se saldo_financiado não mudou, não atualizar saldo_devedor (preservar histórico de pagamentos)
      
      // NÃO atualizar prazo_nominal automaticamente quando quantidade_parcelas muda
      // O prazo_nominal representa quantos meses faltam para pagar e deve ser calculado
      // baseado nos boletos pagos, não resetado para quantidade_parcelas
      // Se necessário recalcular, deve ser feito separadamente considerando o histórico de pagamentos
    }

    if (fields.length === 0) {
      throw new BadRequestException('Nenhum campo fornecido para atualização');
    }

    // Atualizar timestamp (CURRENT_TIMESTAMP é função SQL, não precisa de placeholder)
    fields.push('updated_at = CURRENT_TIMESTAMP');

    // Executar atualização (id é passado separadamente para o WHERE)
    db.prepare(`UPDATE contratos SET ${fields.join(', ')} WHERE id = ?`).run(
      ...values,
      id,
    );

    // Se dia_do_vencimento foi alterado, regenerar boletos
    if (updateContratoDto.dia_do_vencimento !== undefined) {
      await this.boletosService.gerarBoletosComDiaVencimento(id);
    }

    // Retornar contrato atualizado
    return this.findOne(id);
  }

  async aplicarReajuste(id: number, updateReajusteDto: any): Promise<Contrato> {
    // Validar existência do contrato
    const contrato = await this.findOne(id);

    const db = this.databaseService.getDb();
    const indiceReajuste = updateReajusteDto.indice_de_reajuste;
    const dataReajuste = updateReajusteDto.data_do_reajuste || new Date().toISOString().split('T')[0];

    if (indiceReajuste === undefined || indiceReajuste === null) {
      throw new BadRequestException('Índice de reajuste é obrigatório');
    }

    // Calcular novo saldo_devedor com base no índice de reajuste
    // Lógica: novo_saldo_devedor = saldo_devedor_atual * (1 + indice_reajuste / 100)
    const novoSaldoDevedor = Math.round(contrato.saldo_devedor * (1 + indiceReajuste / 100) * 100) / 100;

    // Atualizar contrato com novo índice e data do reajuste
    db.prepare(
      `UPDATE contratos 
       SET indice_de_reajuste = ?, 
           data_do_ultimo_reajuste = ?,
           saldo_devedor = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`
    ).run(indiceReajuste, dataReajuste, novoSaldoDevedor, id);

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

    // Verificar se há boletos liquidados (via retorno CNAB) ou baixados (liquidação manual)
    const boletosLiquidados = db
      .prepare(
        'SELECT COUNT(*) as count FROM boletos WHERE contrato_id = ? AND status IN (?, ?)',
      )
      .get(id, 'liquidado', 'baixado') as { count: number };

    if (boletosLiquidados.count > 0) {
      throw new ConflictException(
        'Não é possível excluir contrato com boletos liquidados ou baixados',
      );
    }

    // Excluir do banco (boletos serão excluídos em cascata)
    db.prepare('DELETE FROM contratos WHERE id = ?').run(id);
  }

}
