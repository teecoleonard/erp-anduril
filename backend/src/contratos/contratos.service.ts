import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { CadastroContratualService } from '../clientes/cadastro-contratual.service';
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
  cliente_nome?: string; // Buscado via JOIN com cadastro_contratual (não está na tabela)
  cpf_cnpj?: string; // Buscado via JOIN com cadastro_contratual.cpf_cnpj (não está na tabela)
  numero_contrato: string;
  data_assinatura: string;
  saldo_financiado: number;
  valor_parcela: number;
  corretor?: string;
  taxa: number;
  valor_entrada?: number;
  data_vencimento?: string;
  primeira_parcela?: number;
  saldo_devedor: number;
  valor_total: number;
  quantidade_parcelas: number;
  parcelas_liquidadas?: number; // ✨ Número de parcelas liquidadas (com status 'liquidado' ou 'baixado')
  indice_de_reajuste?: number;
  data_do_ultimo_reajuste?: string;
  contrato_especial?: boolean;
  é_contrato_antigo?: boolean; // ✨ Flag indicando se é contrato antigo (importado)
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
  ) {}

  /**
   * ✨ NOVO: Calcula data_vencimento dinamicamente
   * - Se tem data_do_ultimo_reajuste: data_reajuste + 1 ano
   * - Senão: data_assinatura + 1 ano
   * 
   * Isso garante que contrato só vence se ficar >1 ano sem reajuste
   */
  private calcularDataVencimentoDinamica(
    dataAssinatura: string,
    dataUltimoReajuste: string | null | undefined,
  ): string {
    const dataBase = dataUltimoReajuste ? new Date(dataUltimoReajuste) : new Date(dataAssinatura);
    const dataVencimento = new Date(dataBase);
    dataVencimento.setFullYear(dataVencimento.getFullYear() + 1);
    return dataVencimento.toISOString().split('T')[0];
  }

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

    // ✨ NOVO: Se é pago à vista, override de campos obrigatórios
    if (createContratoDto.pago_a_vista) {
      console.log(`💰 [CONTRATO PAGO À VISTA] Criando contrato pago imediatamente...`);
      // Para contrato pago à vista:
      // - Não tem parcelas
      // - Não tem boletos
      // - Status nasce como FINALIZADO
      // - Saldo devedor = 0
      // - Valor entrada = null (não aplicável)
      createContratoDto.quantidade_parcelas = 0;
      createContratoDto.valor_entrada = undefined;
      createContratoDto.dia_do_vencimento = 1; // Dia irrelevante, será ignorado
      createContratoDto.primeira_parcela = undefined;
      createContratoDto.status = StatusContrato.FINALIZADO;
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

    // ✅ Validar dia_do_vencimento (obrigatório - a menos que seja pago à vista)
    if (!createContratoDto.pago_a_vista && (!createContratoDto.dia_do_vencimento || createContratoDto.dia_do_vencimento < 1 || createContratoDto.dia_do_vencimento > 31)) {
      throw new BadRequestException(
        'Dia do vencimento deve ser fornecido e estar entre 1 e 31',
      );
    }

    // ✅ Validar quantidade_parcelas (obrigatório - a menos que seja pago à vista)
    if (!createContratoDto.pago_a_vista && (!createContratoDto.quantidade_parcelas || createContratoDto.quantidade_parcelas < 1)) {
      throw new BadRequestException(
        'Quantidade de parcelas deve ser maior que zero para contratos com parcelamento',
      );
    }

    // Calcular valores
    const valorEntrada = createContratoDto.valor_entrada || 0;
    const saldoFinanciado = createContratoDto.valor_total - valorEntrada;
    
    // ✨ Para contrato pago à vista: não há parcelas, então valor_parcela = 0
    // Para contratos com parcelamento: calcular valor por parcela
    const valorParcela = createContratoDto.pago_a_vista 
      ? 0 
      : Math.round((saldoFinanciado / (createContratoDto.quantidade_parcelas || 1)) * 100) / 100;
    
    const primeiraParcela = createContratoDto.pago_a_vista ? 0 : (createContratoDto.primeira_parcela ?? valorParcela);
    const taxa = createContratoDto.taxa || 0;
    const diaDoVencimento = createContratoDto.dia_do_vencimento || 1;
    // data_assinatura pode ser fornecida ou usa a data atual
    const dataAssinatura = createContratoDto.data_assinatura || new Date().toISOString().split('T')[0];

    // ✨ NOVO: Lógica inteligente para data_vencimento (respeita contratos antigos)
    let dataVencimentoCalculada: string;
    const éContratoAntigo = createContratoDto.é_contrato_antigo || false;

    if (createContratoDto.pago_a_vista) {
      // Contrato pago à vista: data de vencimento é hoje (já vencido de imediato)
      dataVencimentoCalculada = new Date().toISOString().split('T')[0];
      console.log(`💰 [PAGO À VISTA] Data de vencimento definida como hoje: ${dataVencimentoCalculada}`);
    } else if (éContratoAntigo && createContratoDto.data_vencimento) {
      // Contrato antigo: usar data informada manualmente (fixa)
      dataVencimentoCalculada = createContratoDto.data_vencimento;
      console.log(`📅 [CONTRATO ANTIGO] Data de vencimento manual (fixa): ${dataVencimentoCalculada}`);
    } else {
      // Contrato novo: usar função helper (dinâmica baseada em reajuste)
      // Inicialmente: data_assinatura + 1 ano
      // Após reajuste: data_do_ultimo_reajuste + 1 ano
      dataVencimentoCalculada = this.calcularDataVencimentoDinamica(dataAssinatura, null);
      console.log(`📅 [CONTRATO NOVO] Data de vencimento dinâmica: ${dataVencimentoCalculada}`);
    }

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
      // ✅ data_vencimento segue lógica inteligente (manual se antigo, calculada se novo)
      const result = db
        .prepare(
          `INSERT INTO contratos (
            cliente_id, terreno_id, numero_contrato, data_assinatura,
            saldo_financiado, valor_parcela, corretor, taxa, valor_entrada,
            data_vencimento, primeira_parcela, saldo_devedor, indice_de_reajuste,
            valor_total, quantidade_parcelas, contrato_especial, é_contrato_antigo, dia_do_vencimento, status
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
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
          dataVencimentoCalculada, // ✅ Usa data inteligente (manual ou automática)
          primeiraParcela,
          createContratoDto.pago_a_vista ? 0 : saldoFinanciado, // ✨ Para pago à vista: saldo_devedor = 0
          createContratoDto.indice_de_reajuste ?? null, // Índice de reajuste inicial sempre é null (ele a ser aplicado depois de 1 ano)
          createContratoDto.valor_total,
          createContratoDto.quantidade_parcelas,
          createContratoDto.contrato_especial ? 1 : 0,
          éContratoAntigo ? 1 : 0, // ✨ NOVO: Flag é_contrato_antigo
          diaDoVencimento,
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
          c.corretor, c.taxa, c.data_vencimento,
          c.primeira_parcela, c.saldo_devedor, c.quantidade_parcelas, c.status,
          c.indice_de_reajuste, c.data_do_ultimo_reajuste, c.contrato_especial, c.é_contrato_antigo,
          c.dia_do_vencimento,          
          c.created_at, c.updated_at,
          cc.nome_completo as cliente_nome,
          cc.cpf_cnpj
        FROM contratos c
        INNER JOIN cadastro_contratual cc ON c.cliente_id = cc.id
        ORDER BY c.data_assinatura DESC`,
      )
      .all() as Contrato[];

    // ✨ Adicionar contagem de parcelas liquidadas para cada contrato
    const contatosComLiquidadas = contratos.map(contrato => {
      const result = db
        .prepare(
          'SELECT COUNT(*) as count FROM boletos WHERE contrato_id = ? AND status IN (?, ?)',
        )
        .get(contrato.id, 'liquidado', 'baixado') as { count: number };
      
      return {
        ...contrato,
        parcelas_liquidadas: result.count,
      };
    });

    // ✨ NOTA: data_vencimento já é atualizado no banco por atualizarStatusPorDataVencimento()
    // Não precisa recalcular aqui - banco está sempre sincronizado

    return contatosComLiquidadas;
  }

  /**
   * Atualiza status dos contratos baseado na data de vencimento DINÂMICA
   * - Status 'finalizado': quando data_vencimento passou E todos boletos estão liquidados
   * - Status 'vencido': quando data_vencimento passou E tem boletos pendentes
   * - Status 'a_vencer': quando faltam 30 dias ou menos até a data_vencimento
   * 
   * ✨ NOVO: data_vencimento agora é calculada dinamicamente:
   * - Se data_do_ultimo_reajuste existe → data_reajuste + 1 ano
   * - Senão → data_assinatura + 1 ano
   */
  async atualizarStatusPorDataVencimento(): Promise<void> {
    const db = this.databaseService.getDb();
    const hoje = new Date();
    const hojeStr = hoje.toISOString().split('T')[0]; // YYYY-MM-DD
    
    // Calcular data limite (30 dias a partir de hoje)
    const data30diasFutura = new Date(hoje);
    data30diasFutura.setDate(data30diasFutura.getDate() + 30);
    const data30diasStr = data30diasFutura.toISOString().split('T')[0];

    // ✨ NOVO: Buscar todos os contratos para calcular data_vencimento dinamicamente
    const contratos = db
      .prepare(
        `SELECT 
          c.id, c.status, c.data_assinatura, c.data_do_ultimo_reajuste, c.é_contrato_antigo, c.contrato_especial, c.data_vencimento
        FROM contratos c
        WHERE c.status NOT IN (?, ?)`,
      )
      .all(StatusContrato.FINALIZADO, StatusContrato.CANCELADO) as Array<{
      id: number;
      status: string;
      data_assinatura: string;
      data_do_ultimo_reajuste: string | null;
      é_contrato_antigo: number;
      contrato_especial: number;
      data_vencimento: string;
    }>;

    // Processar cada contrato e atualizar status
    for (const contrato of contratos) {
      // ✨ Calcular data_vencimento dinamicamente (exceto para contratos antigos ou especiais)
      let dataVencimentoEfetiva: string;
      if (contrato.é_contrato_antigo || contrato.contrato_especial) {
        // Contrato antigo ou especial: usar data armazenada (fixa) - não recalcular
        dataVencimentoEfetiva = contrato.data_vencimento;
        if (contrato.contrato_especial) {
          console.log(`[ATUALIZAR STATUS] 🔒 Contrato especial ${contrato.id} - data_vencimento PRESERVADA (não recalculada): ${dataVencimentoEfetiva}`);
        }
      } else {
        // Contrato novo: calcular dinamicamente
        dataVencimentoEfetiva = this.calcularDataVencimentoDinamica(
          contrato.data_assinatura,
          contrato.data_do_ultimo_reajuste,
        );
      }

      // Verificar se tem boletos pendentes
      const temBoletosPendentes = db
        .prepare(
          `SELECT COUNT(*) as count FROM boletos b 
           WHERE b.contrato_id = ? AND b.status IN ('emitido', 'aberto', 'vencido', 'pendente')`,
        )
        .get(contrato.id) as { count: number };

      // Verificar se tem algum boleto criado
      const temBoletoCriado = db
        .prepare(
          `SELECT COUNT(*) as count FROM boletos b WHERE b.contrato_id = ?`,
        )
        .get(contrato.id) as { count: number };

      // ✨ NOVO: Determinar novo status baseado em data_vencimento dinâmica
      let novoStatus: string | null = null;

      if (dataVencimentoEfetiva < hojeStr) {
        // Data vencimento passou
        // ✅ VENCIDO: Quando data passou, independente de ter boletos ou não
        // ✅ FINALIZADO: Só quando data passou E tem boletos criados E todos foram liquidados
        if (temBoletoCriado.count > 0 && temBoletosPendentes.count === 0) {
          // Tem boletos criados e TODOS foram liquidados
          novoStatus = StatusContrato.FINALIZADO;
        } else {
          // Sem boletos criados OU tem boletos pendentes
          novoStatus = StatusContrato.VENCIDO;
        }
      } else if (dataVencimentoEfetiva >= hojeStr && dataVencimentoEfetiva <= data30diasStr) {
        // Faltam ≤30 dias
        novoStatus = StatusContrato.A_VENCER;
      }

      // ✨ NOVO: Atualizar data_vencimento E status no banco
      // SEMPRE atualizar data_vencimento para manter banco sincronizado
      // Necessário para exportações em Excel funcionarem corretamente
      if (novoStatus && novoStatus !== contrato.status) {
        // Mudou status E data_vencimento
        db.prepare(
          `UPDATE contratos 
           SET status = ?, data_vencimento = ?, updated_at = CURRENT_TIMESTAMP 
           WHERE id = ?`,
        ).run(novoStatus, dataVencimentoEfetiva, contrato.id);
      } else if (dataVencimentoEfetiva !== contrato.data_vencimento) {
        // Só mudou data_vencimento (não mudou status)
        db.prepare(
          `UPDATE contratos 
           SET data_vencimento = ?, updated_at = CURRENT_TIMESTAMP 
           WHERE id = ?`,
        ).run(dataVencimentoEfetiva, contrato.id);
      }
    }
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
          AND b.status IN ('aberto', 'aberto_parcialmente', 'vencido')
          AND b.status IN ('aberto', 'vencido', 'aberto_parcialmente')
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
          c.corretor, c.taxa, c.data_vencimento,
          c.primeira_parcela, c.saldo_devedor, c.quantidade_parcelas, c.status,
          c.indice_de_reajuste, c.data_do_ultimo_reajuste, c.contrato_especial, c.é_contrato_antigo,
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

    // ✨ Adicionar contagem de parcelas liquidadas
    const result = db
      .prepare(
        'SELECT COUNT(*) as count FROM boletos WHERE contrato_id = ? AND status IN (?, ?)',
      )
      .get(id, 'liquidado', 'baixado') as { count: number };
    
    contrato.parcelas_liquidadas = result.count;

    // ✨ NOTA: data_vencimento já é atualizado no banco por atualizarStatusPorDataVencimento()
    // Não precisa recalcular aqui - banco está sempre sincronizado

    return contrato;
  }

  async update(
    id: number,
    updateContratoDto: UpdateContratoDto,
  ): Promise<Contrato> {
    const db = this.databaseService.getDb();

    // Buscar contrato atual para validar existência e verificar valores originais
    const contratoAtual = await this.findOne(id);

    // Campos imutáveis após a criação
    const camposBloqueados = {
      numero_contrato: 'Número do contrato',
      cliente_id: 'Cliente',
      terreno_id: 'Terreno',
      valor_total: 'Valor total',
      valor_entrada: 'Valor de entrada',
      quantidade_parcelas: 'Quantidade de parcelas',
      data_assinatura: 'Data de assinatura',
      // NOTA: primeira_parcela foi removida pois é derivada de outros campos
    };

    // Validar que cliente_id e terreno_id não podem ser alterados após criação
    // Esses campos são imutáveis pois definem a identidade fundamental do contrato
    for (const [campo, nomeCampo] of Object.entries(camposBloqueados)) { 
      if ((updateContratoDto as Record<string, any>)[campo] !== undefined && (updateContratoDto as Record<string, any>)[campo] !== (contratoAtual as Record<string, any>)[campo]) {
        throw new BadRequestException(
          `O campo "${nomeCampo}" não pode ser alterado após a criação do contrato.`,
        );
      }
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
    
    if (updateContratoDto.taxa !== undefined) {
      fields.push('taxa = ?');
      values.push(updateContratoDto.taxa);
    }
    
    if (updateContratoDto.corretor !== undefined) {
      fields.push('corretor = ?');
      values.push(updateContratoDto.corretor ?? null);
    }
    
    if (updateContratoDto.data_vencimento !== undefined) {
      fields.push('data_vencimento = ?');
      values.push(updateContratoDto.data_vencimento ?? null);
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
        ).run(StatusTerreno.DISPONIVEL, contratoAtual.terreno_id);
      }
    }

    if (fields.length === 0) {
      throw new BadRequestException('Nenhum campo fornecido para atualização');
    }

    fields.push('updated_at = CURRENT_TIMESTAMP');
    db.prepare(`UPDATE contratos SET ${fields.join(', ')} WHERE id = ?`).run(...values, id);

    // Retornar contrato atualizado
    return this.findOne(id);
  }

  /**
   * Recalcula o saldo_devedor de um contrato
   * FÓRMULA: saldo_devedor = (valor_total - entrada) - SUM(valor_pago)
   * Isso reflete o quanto ainda falta pagar do contrato
   */
  recalcularSaldoDevedor(contratoId: number): number {
    const db = this.databaseService.getDb();
    
    // Buscar o contrato para obter valor_total e valor_entrada
    const contrato = db
      .prepare(`SELECT valor_total, valor_entrada FROM contratos WHERE id = ?`)
      .get(contratoId) as { valor_total: number; valor_entrada: number } | undefined;

    if (!contrato) {
      console.log(`[SALDO DEVEDOR] Contrato ${contratoId} não encontrado`);
      return 0;
    }

    // Somar todos os valores pagos (valor_pago dos boletos)
    const resultado = db
      .prepare(
        `SELECT COALESCE(SUM(valor_pago), 0) as soma_pago 
         FROM boletos 
         WHERE contrato_id = ? AND valor_pago IS NOT NULL`,
      )
      .get(contratoId) as { soma_pago: number } | undefined;

    const somaPago = resultado?.soma_pago ?? 0;
    const saldoFinanciado = contrato.valor_total - contrato.valor_entrada;
    const novoSaldoDevedor = saldoFinanciado - somaPago;
    
    console.log(`[SALDO DEVEDOR] Recalculando para contrato ${contratoId}`);
    console.log(`[SALDO DEVEDOR] Valor total: R$ ${contrato.valor_total}`);
    console.log(`[SALDO DEVEDOR] Valor entrada: R$ ${contrato.valor_entrada}`);
    console.log(`[SALDO DEVEDOR] Saldo financiado: R$ ${saldoFinanciado}`);
    console.log(`[SALDO DEVEDOR] Soma pago: R$ ${somaPago}`);
    console.log(`[SALDO DEVEDOR] Novo saldo devedor: R$ ${novoSaldoDevedor}`);
    
    return Math.round(novoSaldoDevedor * 100) / 100;
  }

  /**
   * Sincroniza o saldo_devedor de um contrato com a soma dos boletos abertos
   * Retorna o contrato atualizado
   */
  async sincronizarSaldoDevedor(contratoId: number): Promise<Contrato> {
    const db = this.databaseService.getDb();
    
    // Validar existência do contrato
    await this.findOne(contratoId);
    
    // Recalcular saldo devedor
    const novoSaldoDevedor = this.recalcularSaldoDevedor(contratoId);
    
    // Atualizar no banco
    db.prepare(
      `UPDATE contratos 
       SET saldo_devedor = ?, updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
    ).run(novoSaldoDevedor, contratoId);
    
    console.log(`[SALDO DEVEDOR] ✅ Saldo devedor sincronizado para contrato ${contratoId}: R$ ${novoSaldoDevedor}`);
    
    // Retornar contrato atualizado
    return await this.findOne(contratoId);
  }

  async aplicarReajuste(id: number, updateReajusteDto: any): Promise<Contrato> {
    console.log(`\n[DEBUG REAJUSTE] Iniciando aplicação de reajuste para contrato ID: ${id}`);
    console.log(`[DEBUG REAJUSTE] DTO recebido:`, updateReajusteDto);

    // Validar existência do contrato
    const contrato = await this.findOne(id);
    console.log(`[DEBUG REAJUSTE] Contrato encontrado:`, {
      id: contrato.id,
      numero_contrato: contrato.numero_contrato,
      saldo_devedor_atual: contrato.saldo_devedor,
      data_do_ultimo_reajuste: contrato.data_do_ultimo_reajuste,
    });

    const db = this.databaseService.getDb();
    const indiceReajuste = updateReajusteDto.indice_de_reajuste;
    const dataReajuste = updateReajusteDto.data_do_reajuste || new Date().toISOString().split('T')[0];

    console.log(`[DEBUG REAJUSTE] Índice de reajuste: ${indiceReajuste}%`);
    console.log(`[DEBUG REAJUSTE] Data do reajuste: ${dataReajuste}`);

    if (indiceReajuste === undefined || indiceReajuste === null) {
      console.error(`[DEBUG REAJUSTE] ❌ Índice de reajuste não fornecido!`);
      throw new BadRequestException('Índice de reajuste é obrigatório');
    }

    // ✅ NOVO: Validar se 1 ano passou desde o último reajuste
    if (contrato.data_do_ultimo_reajuste) {
      console.log(`[DEBUG REAJUSTE] Último reajuste em: ${contrato.data_do_ultimo_reajuste}`);
      const ultimaData = new Date(contrato.data_do_ultimo_reajuste);
      const dataAtualReajuste = new Date(dataReajuste);
      const diasDecorridos = Math.floor(
        (dataAtualReajuste.getTime() - ultimaData.getTime()) / (1000 * 60 * 60 * 24),
      );

      console.log(`[DEBUG REAJUSTE] Dias decorridos desde último reajuste: ${diasDecorridos}`);

      if (diasDecorridos < 365) {
        const proximaDataReajuste = new Date(ultimaData);
        proximaDataReajuste.setFullYear(proximaDataReajuste.getFullYear() + 1);
        console.error(`[DEBUG REAJUSTE] ❌ Reajuste solicitado muito cedo! Próximo permitido em ${proximaDataReajuste.toISOString().split('T')[0]}`);
        throw new BadRequestException(
          `Reajuste já foi realizado em ${contrato.data_do_ultimo_reajuste}. ` +
          `Próximo reajuste permitido apenas em ${proximaDataReajuste.toISOString().split('T')[0]}`,
        );
      }
    } else {
      console.log(`[DEBUG REAJUSTE] ℹ️ Nenhum reajuste anterior encontrado - é o primeiro reajuste`);
    }

    // ⚠️ IMPORTANTE: NÃO alterar boletos já criados!
    // Boletos já gerados mantêm seu valor original - são uma obrigação contraída
    // O reajuste é aplicado apenas ao valor_parcela base do contrato
    // Para boletos que ainda serão gerados no futuro
    
    console.log(`[DEBUG REAJUSTE] Calculando novo valor_parcela base para boletos futuros...`);
    
    // Calcular novo valor_parcela para boletos que ainda faltam gerar
    // novo_valor_parcela = valor_parcela_atual * (1 + índice/100)
    const novoValorParcela = Math.round(contrato.valor_parcela * (1 + indiceReajuste / 100) * 100) / 100;
    
    console.log(`[DEBUG REAJUSTE] Novo valor_parcela (para boletos futuros):`);
    console.log(`  Valor anterior: R$ ${contrato.valor_parcela}`);
    console.log(`  Fórmula: ${contrato.valor_parcela} * (1 + ${indiceReajuste}/100)`);
    console.log(`  Novo valor: R$ ${novoValorParcela}`);
    console.log(`  Diferença: R$ ${novoValorParcela - contrato.valor_parcela}`);

    // ✅ Recalcular saldo_devedor baseado na soma dos boletos abertos
    // Boletos abertos (já criados) mantêm seu valor original
    // saldo_devedor = SUM(boletos.valor_parcela WHERE status='aberto')
    const novoSaldoDevedor = this.recalcularSaldoDevedor(id);
    
    console.log(`[DEBUG REAJUSTE] Recalculando saldo_devedor (soma dos boletos existentes):`);
    console.log(`  Saldo anterior: R$ ${contrato.saldo_devedor}`);
    console.log(`  Saldo novo (SUM dos boletos abertos): R$ ${novoSaldoDevedor}`);
    console.log(`  Diferença: R$ ${novoSaldoDevedor - contrato.saldo_devedor}`);
    console.log(`  ℹ️ Nota: Boletos já criados mantêm seu valor original`);

    // ✨ NOVO: Proteger data_vencimento se for contrato antigo
    if (contrato.é_contrato_antigo) {
      console.log(`[DEBUG REAJUSTE] 🔒 [CONTRATO ANTIGO] Data de vencimento está protegida: ${contrato.data_vencimento}`);
      console.log(`[DEBUG REAJUSTE]     A data não será alterada durante o reajuste`);
    }

    // ✨ NOVO: Calcular nova data_vencimento para contratos novos
    // Para contratos antigos, mantém a data fixa
    let novaDataVencimento = contrato.data_vencimento;
    if (!contrato.é_contrato_antigo) {
      // Contrato novo: recalcular data_vencimento = data_reajuste + 1 ano
      novaDataVencimento = this.calcularDataVencimentoDinamica(contrato.data_assinatura, dataReajuste);
      console.log(`[DEBUG REAJUSTE] 📅 [CONTRATO NOVO] Data de vencimento recalculada: ${contrato.data_vencimento} → ${novaDataVencimento}`);
    }

    // ✨ NOVO: Resetar status para ATIVO ao aplicar reajuste
    // Se o contrato estava VENCIDO ou A_VENCER, volta para ATIVO após recalcular data_vencimento
    let novoStatus = contrato.status;
    if (contrato.status === StatusContrato.VENCIDO || contrato.status === StatusContrato.A_VENCER) {
      novoStatus = StatusContrato.ATIVO;
      console.log(`[DEBUG REAJUSTE] 🔄 Status atualizado: ${contrato.status} → ${novoStatus}`);
    }

    // Atualizar contrato com novo índice, data do reajuste, valor_parcela, data_vencimento e status
    console.log(`[DEBUG REAJUSTE] Atualizando registro do contrato...`);
    db.prepare(
      `UPDATE contratos 
       SET indice_de_reajuste = ?, 
           data_do_ultimo_reajuste = ?,
           valor_parcela = ?,
           saldo_devedor = ?,
           data_vencimento = ?,
           status = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
    ).run(indiceReajuste, dataReajuste, novoValorParcela, novoSaldoDevedor, novaDataVencimento, novoStatus, id);

    console.log(`[DEBUG REAJUSTE] ✅ Contrato atualizado com sucesso!`);
    console.log(`[DEBUG REAJUSTE] Resumo do reajuste:`);
    console.log(`  - Índice aplicado: ${indiceReajuste}%`);
    console.log(`  - Data do reajuste: ${dataReajuste}`);
    console.log(`  - Novo valor_parcela (para futuros boletos): R$ ${novoValorParcela}`);
    console.log(`  - Saldo devedor recalculado: R$ ${novoSaldoDevedor}`);
    console.log(`  - ⚠️ Boletos abertos mantêm valor original`);
    if (novoStatus !== contrato.status) {
      console.log(`  - 🔄 Status atualizado: ${contrato.status} → ${novoStatus}`);
    }
    if (!contrato.é_contrato_antigo) {
      console.log(`  - 📅 Data de vencimento recalculada: ${contrato.data_vencimento} → ${novaDataVencimento}`);
    } else {
      console.log(`  - 🔒 Data de vencimento mantida (contrato antigo): ${contrato.data_vencimento}`);
    }

    // Retornar contrato atualizado
    const contratoAtualizado = await this.findOne(id);
    console.log(`[DEBUG REAJUSTE] Contrato atualizado retornado com sucesso\n`);
    return contratoAtualizado;
  }

  // ✨ NOVO: Aplicar ajuste manual de data_vencimento para contratos especiais
  async aplicarAjusteManual(id: number, ajusteManualDto: any): Promise<Contrato> {
    console.log(`\n[DEBUG AJUSTE MANUAL] Iniciando ajuste manual para contrato ID: ${id}`);
    console.log(`[DEBUG AJUSTE MANUAL] Banco de dados: ${this.databaseService.getDbPath()}`);
    console.log(`[DEBUG AJUSTE MANUAL] DTO recebido:`, ajusteManualDto);

    // Validar existência do contrato
    const contrato = await this.findOne(id);
    console.log(`[DEBUG AJUSTE MANUAL] Contrato encontrado:`, {
      id: contrato.id,
      numero_contrato: contrato.numero_contrato,
      contrato_especial: contrato.contrato_especial,
      data_vencimento: contrato.data_vencimento,
    });

    // ✅ Validar que é um contrato especial
    if (!contrato.contrato_especial) {
      console.error(`[DEBUG AJUSTE MANUAL] ❌ Este não é um contrato especial!`);
      throw new BadRequestException('Ajuste manual é permitido apenas para contratos especiais');
    }

    // ✅ Validar que data_vencimento existe
    if (!contrato.data_vencimento) {
      console.error(`[DEBUG AJUSTE MANUAL] ❌ Contrato não possui data de vencimento!`);
      throw new BadRequestException('Contrato deve possuir uma data de vencimento');
    }

    // ✅ Validar que está dentro do mês do vencimento
    const dataVencimento = new Date(contrato.data_vencimento);
    const hoje = new Date();
    const proximoMês = new Date(hoje);
    proximoMês.setMonth(proximoMês.getMonth() + 1);

    // Verificar se o mês/ano da data de vencimento é o mesmo ou próximo
    const mesVencimento = dataVencimento.getMonth();
    const anoVencimento = dataVencimento.getFullYear();
    const mesAtual = hoje.getMonth();
    const anoAtual = hoje.getFullYear();
    const mesProximo = proximoMês.getMonth();
    const anoProximo = proximoMês.getFullYear();

    const estaDentroDoMesVencimento = 
      (mesVencimento === mesAtual && anoVencimento === anoAtual) ||
      (mesVencimento === mesProximo && anoVencimento === anoProximo);

    if (!estaDentroDoMesVencimento) {
      console.error(`[DEBUG AJUSTE MANUAL] ❌ Não está dentro do mês de vencimento!`);
      console.error(`  Vencimento: ${contrato.data_vencimento}`);
      console.error(`  Mês de vencimento: ${mesVencimento + 1}/${anoVencimento}`);
      console.error(`  Mês atual: ${mesAtual + 1}/${anoAtual}`);
      console.error(`  Próximo mês: ${mesProximo + 1}/${anoProximo}`);
      throw new BadRequestException(
        `Ajuste manual é permitido apenas durante o mês de vencimento (${dataVencimento.toLocaleDateString('pt-BR')})`
      );
    }

    const novaDataVencimento = ajusteManualDto.data_vencimento;
    console.log(`[DEBUG AJUSTE MANUAL] Atualizando data de vencimento:`);
    console.log(`  Data anterior: ${contrato.data_vencimento}`);
    console.log(`  Nova data: ${novaDataVencimento}`);

    // Atualizar contrato com nova data_vencimento
    const db = this.databaseService.getDb();
    const updateResult = db.prepare(
      `UPDATE contratos 
       SET data_vencimento = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
    ).run(novaDataVencimento, id);

    console.log(`[DEBUG AJUSTE MANUAL] Resultado do UPDATE:`, {
      changes: updateResult.changes,
      lastInsertRowid: updateResult.lastInsertRowid,
    });

    if (updateResult.changes === 0) {
      console.error(`[DEBUG AJUSTE MANUAL] ❌ Nenhuma linha foi atualizada! ID procurado: ${id}`);
      throw new BadRequestException(`Contrato com ID ${id} não pôde ser atualizado`);
    }

    // 🔍 DEBUG: Verificar IMEDIATAMENTE se o dado foi salvo no banco
    const contratoVerificacao = db.prepare(
      `SELECT id, data_vencimento, updated_at FROM contratos WHERE id = ?`
    ).get(id) as { id: number; data_vencimento: string; updated_at: string } | undefined;

    console.log(`[DEBUG AJUSTE MANUAL] ✅ Verificação de escrita (SELECT imediato):`);
    if (contratoVerificacao) {
      console.log(`  ID: ${contratoVerificacao.id}`);
      console.log(`  Data salva no banco: ${contratoVerificacao.data_vencimento}`);
      console.log(`  Última atualização: ${contratoVerificacao.updated_at}`);
      console.log(`  Valor esperado: ${novaDataVencimento}`);
      console.log(`  ✅ Verificação: ${contratoVerificacao.data_vencimento === novaDataVencimento ? 'SUCESSO' : '❌ FALHA - valores diferentes!'}`);
    } else {
      console.error(`[DEBUG AJUSTE MANUAL] ❌ Contrato não encontrado na verificação!`);
    }

    console.log(`[DEBUG AJUSTE MANUAL] ✅ Data de vencimento atualizada com sucesso!`);

    // Retornar contrato atualizado
    const contratoAtualizado = await this.findOne(id);
    console.log(`[DEBUG AJUSTE MANUAL] Contrato atualizado retornado com sucesso\n`);
    return contratoAtualizado;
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

    // Liberar o terreno associado
    db.prepare(
      `UPDATE terrenos 
       SET status = ?, updated_at = CURRENT_TIMESTAMP 
       WHERE id = (SELECT terreno_id FROM contratos WHERE id = ?)`,
    ).run(StatusTerreno.DISPONIVEL, id);

    // Excluir do banco (boletos serão excluídos em cascata)
    db.prepare('DELETE FROM contratos WHERE id = ?').run(id);
  }

  /**
   * Obtém contadores de contratos a vencer e com reajuste pendente
   * Útil para dashboard mostrar alertas
   */
  async obterEstatisticasContratos(): Promise<{
    aVencer: number;
    vencidos: number;
    comReajustePendente: number;
  }> {
    const db = this.databaseService.getDb();
    const hoje = new Date();
    const hojeStr = hoje.toISOString().split('T')[0];

    // Data limite (30 dias a partir de hoje)
    const data30diasFutura = new Date(hoje);
    data30diasFutura.setDate(data30diasFutura.getDate() + 30);
    const data30diasStr = data30diasFutura.toISOString().split('T')[0];

    // Contratos a vencer (faltam ≤ 30 dias)
    const aVencer = db
      .prepare(
        `SELECT COUNT(*) as count FROM contratos 
         WHERE status NOT IN (?, ?, ?)
           AND data_vencimento >= ? 
           AND data_vencimento <= ?`,
      )
      .get(StatusContrato.FINALIZADO, StatusContrato.CANCELADO, StatusContrato.INADIMPLENTE, hojeStr, data30diasStr) as {
      count: number;
    };

    // Contratos vencidos
    const vencidos = db
      .prepare(
        `SELECT COUNT(*) as count FROM contratos 
         WHERE status NOT IN (?, ?, ?)
           AND data_vencimento < ?`,
      )
      .get(StatusContrato.FINALIZADO, StatusContrato.CANCELADO, StatusContrato.INADIMPLENTE, hojeStr) as {
      count: number;
    };

    // Contratos com reajuste pendente
    // Se nunca foi reajustado: data_do_ultimo_reajuste é NULL
    // Se foi reajustado: verificar se 1 ano passou desde último reajuste
    const comReajustePendente = db
      .prepare(
        `SELECT COUNT(*) as count FROM contratos 
         WHERE status NOT IN (?, ?, ?)
           AND (
             data_do_ultimo_reajuste IS NULL
             OR DATE(data_do_ultimo_reajuste, '+1 year') <= ?
           )`,
      )
      .get(StatusContrato.FINALIZADO, StatusContrato.CANCELADO, StatusContrato.INADIMPLENTE, hojeStr) as {
      count: number;
    };

    return {
      aVencer: aVencer.count,
      vencidos: vencidos.count,
      comReajustePendente: comReajustePendente.count,
    };
  }

  /**
   * Obtém lista de contratos com reajuste pendente para dashboard
   */
  async listarComReajustePendente(): Promise<Contrato[]> {
    const db = this.databaseService.getDb();
    const hoje = new Date();
    const hojeStr = hoje.toISOString().split('T')[0];

    const contratos = db
      .prepare(
        `SELECT 
          c.id, c.cliente_id, c.terreno_id, c.numero_contrato, c.data_assinatura,
          c.valor_total, c.valor_entrada, c.saldo_financiado, c.valor_parcela,
          c.corretor, c.taxa, c.data_vencimento,
          c.primeira_parcela, c.saldo_devedor, c.quantidade_parcelas, c.status,
          c.indice_de_reajuste, c.data_do_ultimo_reajuste, c.contrato_especial,
          c.dia_do_vencimento,
          c.created_at, c.updated_at,
          cc.nome_completo as cliente_nome,
          cc.cpf_cnpj
        FROM contratos c
        INNER JOIN cadastro_contratual cc ON c.cliente_id = cc.id
        WHERE c.status NOT IN (?, ?, ?)
          AND (
            c.data_do_ultimo_reajuste IS NULL
            OR DATE(c.data_do_ultimo_reajuste, '+1 year') <= ?
          )
        ORDER BY c.data_vencimento ASC`,
      )
      .all(
        StatusContrato.FINALIZADO,
        StatusContrato.CANCELADO,
        StatusContrato.INADIMPLENTE,
        hojeStr,
      ) as Contrato[];

    return contratos;
  }

}
