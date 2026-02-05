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

    // ✅ Validar dia_do_vencimento (obrigatório)
    if (!createContratoDto.dia_do_vencimento || createContratoDto.dia_do_vencimento < 1 || createContratoDto.dia_do_vencimento > 31) {
      throw new BadRequestException(
        'Dia do vencimento deve ser fornecido e estar entre 1 e 31',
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
    const diaDoVencimento = createContratoDto.dia_do_vencimento;
    // data_assinatura pode ser fornecida ou usa a data atual
    const dataAssinatura = createContratoDto.data_assinatura || new Date().toISOString().split('T')[0];

    // ✅ NOVO: Calcular data_vencimento automaticamente (anualmente a partir da data de assinatura + 1 ano)
    const dataBruta = new Date(dataAssinatura);
    dataBruta.setFullYear(dataBruta.getFullYear() + 1); // Próximo ano
    
    const dataVencimentoCalculada = dataBruta.toISOString().split('T')[0]; // YYYY-MM-DD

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
      // ✅ data_vencimento é calculada automaticamente (anualmente)
      const result = db
        .prepare(
          `INSERT INTO contratos (
            cliente_id, terreno_id, numero_contrato, data_assinatura,
            saldo_financiado, valor_parcela, corretor, taxa, valor_entrada,
            prazo, prazo_nominal, data_vencimento, primeira_parcela, saldo_devedor, indice_de_reajuste,
            valor_total, quantidade_parcelas, contrato_especial, dia_do_vencimento, status
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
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
          dataVencimentoCalculada, // ✅ Usa data calculada automaticamente
          primeiraParcela,
          saldoFinanciado, // saldo_devedor inicial = saldo_financiado
          createContratoDto.indice_de_reajuste ?? null, // Índice de reajuste inicial sempre é null (ele a ser aplicado depois de 1 ano)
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

    // Campos imutáveis após a criação

    const camposBloqueados = {
      numero_contrato: 'Número do contrato',
      cliente_id: 'Cliente',
      terreno_id: 'Terreno',
      valor_total: 'Valor total',
      valor_entrada: 'Valor de entrada',
      quantidade_parcelas: 'Quantidade de parcelas',
      prazo: 'Prazo',
      data_assinatura: 'Data de assinatura',
      primeira_parcela: 'Primeira parcela',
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

    // Se dia_do_vencimento foi alterado, regenerar boletos
    if (updateContratoDto.dia_do_vencimento !== undefined) {
      await this.boletosService.gerarBoletosComDiaVencimento(id);
    }

    // Retornar contrato atualizado
    return this.findOne(id);
  }

  /**
   * Recalcula o saldo_devedor de um contrato baseado na soma dos boletos abertos
   * IMPORTANTE: Esta função sincroniza o saldo_devedor com a realidade dos boletos
   */
  recalcularSaldoDevedor(contratoId: number): number {
    const db = this.databaseService.getDb();
    
    // Somar todos os boletos com status 'aberto' (não liquidados, não cancelados)
    const resultado = db
      .prepare(
        `SELECT COALESCE(SUM(valor_parcela), 0) as soma 
         FROM boletos 
         WHERE contrato_id = ? AND status = 'aberto'`,
      )
      .get(contratoId) as { soma: number } | undefined;

    const somaBoletosAbertos = resultado?.soma ?? 0;
    
    console.log(`[SALDO DEVEDOR] Recalculando para contrato ${contratoId}`);
    console.log(`[SALDO DEVEDOR] Soma de boletos abertos: R$ ${somaBoletosAbertos}`);
    
    return Math.round(somaBoletosAbertos * 100) / 100;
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

    // Atualizar contrato com novo índice, data do reajuste e novo valor_parcela
    console.log(`[DEBUG REAJUSTE] Atualizando registro do contrato...`);
    db.prepare(
      `UPDATE contratos 
       SET indice_de_reajuste = ?, 
           data_do_ultimo_reajuste = ?,
           valor_parcela = ?,
           saldo_devedor = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
    ).run(indiceReajuste, dataReajuste, novoValorParcela, novoSaldoDevedor, id);

    console.log(`[DEBUG REAJUSTE] ✅ Contrato atualizado com sucesso!`);
    console.log(`[DEBUG REAJUSTE] Resumo do reajuste:`);
    console.log(`  - Índice aplicado: ${indiceReajuste}%`);
    console.log(`  - Data do reajuste: ${dataReajuste}`);
    console.log(`  - Novo valor_parcela (para futuros boletos): R$ ${novoValorParcela}`);
    console.log(`  - Saldo devedor recalculado: R$ ${novoSaldoDevedor}`);
    console.log(`  - ⚠️ Boletos abertos mantêm valor original`);

    // Retornar contrato atualizado
    const contratoAtualizado = await this.findOne(id);
    console.log(`[DEBUG REAJUSTE] Contrato atualizado retornado com sucesso\n`);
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
          c.corretor, c.taxa, c.prazo, c.prazo_nominal, c.data_vencimento,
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
