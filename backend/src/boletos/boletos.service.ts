import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Inject,
  forwardRef,
} from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { UpdateBoletoDto, StatusBoleto } from './dto/update-boleto.dto';
import { FilterBoletoDto } from './dto/filter-boleto.dto';
import { BancoProviderFactory } from './providers/banco-provider.factory';
import { ContratosService } from '../contratos/contratos.service';

export interface Boleto {
  id: number;
  contrato_id: number;
  cliente_id: number;
  cliente_nome?: string;
  cadastro_simplificado_id?: number;
  numero_boleto: string;
  nosso_numero?: string;
  parcela: number;
  valor_parcela: number;
  data_vencimento: string;
  data_pagamento?: string;
  valor_pago?: number;
  status: StatusBoleto;
  codigo_barras?: string;
  linha_digitavel?: string;
  observacoes?: string;
  numero_remessa?: string;
  remessa_id?: number;
  created_at: string;
  updated_at: string;
}

/**
 * Helper para verificar se um pagamento é parcial
 * @param valor_pago - Valor pago em centavos
 * @param valor_parcela - Valor da parcela em reais
 */
function isPagamentoParcial(valor_pago: number | undefined, valor_parcela: number): boolean {
  if (!valor_pago) return false;
  const valor_parcela_centavos = Math.round(valor_parcela * 100);
  return valor_pago > 0 && valor_pago < valor_parcela_centavos;
}

/**
 * Helper para verificar se um pagamento é total
 * @param valor_pago - Valor pago em centavos
 * @param valor_parcela - Valor da parcela em reais
 */
function isPagamentoTotal(valor_pago: number | undefined, valor_parcela: number): boolean {
  if (!valor_pago) return false;
  const valor_parcela_centavos = Math.round(valor_parcela * 100);
  return valor_pago >= valor_parcela_centavos;
}

@Injectable()
export class BoletosService {
  constructor(
    private readonly databaseService: DatabaseService,
    private readonly bancoProviderFactory: BancoProviderFactory,
    @Inject(forwardRef(() => ContratosService))
    private readonly contratosService: ContratosService,
  ) {}

  async findAll(filters?: FilterBoletoDto): Promise<Boleto[]> {
    const db = this.databaseService.getDb();
    
    // Atualizar status de boletos vencidos antes de buscar
    // IMPORTANTE: Fazer ANTES de aplicar filtros para garantir dados atualizados
    await this.atualizarBoletosVencidos();
    
    let query = `
      SELECT 
        b.id, b.contrato_id, b.cliente_id, cc.nome_completo as cliente_nome,
        b.numero_boleto, b.nosso_numero, b.parcela, b.valor_parcela,
        b.data_vencimento, b.data_pagamento, b.valor_pago, b.status,
        b.codigo_barras, b.linha_digitavel, b.observacoes,
        b.created_at, b.updated_at,
        rb.remessa_id, rc.numero_remessa
      FROM boletos b
      LEFT JOIN cadastro_contratual cc ON b.cliente_id = cc.id
      LEFT JOIN remessa_boletos rb ON b.id = rb.boleto_id
      LEFT JOIN remessas_cnab rc ON rb.remessa_id = rc.id
      WHERE 1=1
    `;
    const params: any[] = [];

    // Aplicar filtros
    if (filters?.status) {
      query += ' AND b.status = ?';
      params.push(filters.status);
    }

    if (filters?.contrato_id) {
      query += ' AND b.contrato_id = ?';
      params.push(filters.contrato_id);
    }

    if (filters?.cliente_id) {
      query += ' AND b.cliente_id = ?';
      params.push(filters.cliente_id);
    }

    if (filters?.data_vencimento_inicio) {
      query += ' AND b.data_vencimento >= ?';
      params.push(filters.data_vencimento_inicio);
    }

    if (filters?.data_vencimento_fim) {
      query += ' AND b.data_vencimento <= ?';
      params.push(filters.data_vencimento_fim);
    }

    if (filters?.data_pagamento_inicio) {
      query += ' AND b.data_pagamento >= ?';
      params.push(filters.data_pagamento_inicio);
    }

    if (filters?.data_pagamento_fim) {
      query += ' AND b.data_pagamento <= ?';
      params.push(filters.data_pagamento_fim);
    }

    query += ' ORDER BY b.data_vencimento ASC';

    const boletos = db.prepare(query).all(...params) as Boleto[];
    return boletos;
  }

  /**
   * Atualiza status de boletos para 'vencido' quando a data de vencimento passou
   * Apenas boletos com status 'aberto' são atualizados (não atualiza liquidados, baixados ou cancelados)
   */
  async atualizarBoletosVencidos(): Promise<void> {
    const db = this.databaseService.getDb();
    const hoje = new Date();
    const hojeStr = hoje.toISOString().split('T')[0]; // YYYY-MM-DD

    // Atualizar boletos abertos cuja data de vencimento já passou
    db.prepare(
      `UPDATE boletos 
       SET status = 'vencido', updated_at = CURRENT_TIMESTAMP 
       WHERE status = 'aberto' 
         AND data_vencimento < ?`,
    ).run(hojeStr);
  }

  /**
   * Busca um boleto por ID sem atualizar status de vencimento
   * Usado internamente quando já atualizamos boletos vencidos anteriormente
   */
  async findOneRaw(id: number): Promise<Boleto> {
    const db = this.databaseService.getDb();
    const boleto = db
      .prepare('SELECT * FROM boletos WHERE id = ?')
      .get(id) as Boleto | undefined;

    if (!boleto) {
      throw new NotFoundException(`Boleto com ID ${id} não encontrado`);
    }

    return boleto;
  }

  /**
   * Busca múltiplos boletos por IDs em uma única query (evita N+1)
   * Otimização: retorna todos os boletos em um único round-trip ao banco
   * 
   * @throws BadRequestException se IDs contêm valores inválidos
   * @throws NotFoundException se algum ID não for encontrado
   */
  async findByIds(ids: number[]): Promise<Boleto[]> {
    if (ids.length === 0) {
      return [];
    }

    // Validação: garantir que todos os IDs são números inteiros válidos e não-negativos
    const idsValidos = ids.filter((id) => {
      if (typeof id !== 'number') {
        throw new BadRequestException(
          `ID de boleto inválido: ${id}. Todos os IDs devem ser números inteiros.`
        );
      }
      if (!Number.isInteger(id) || id <= 0) {
        throw new BadRequestException(
          `ID de boleto inválido: ${id}. IDs devem ser números inteiros positivos.`
        );
      }
      return true;
    });

    const db = this.databaseService.getDb();
    
    // Usar placeholders para cada ID
    const placeholders = idsValidos.map(() => '?').join(',');
    const query = `SELECT * FROM boletos WHERE id IN (${placeholders})`;
    
    const boletos = db.prepare(query).all(...idsValidos) as Boleto[];

    // Validar que todos os IDs foram encontrados
    const foundIds = new Set(boletos.map(b => b.id));
    const missingIds = ids.filter(id => !foundIds.has(id));
    
    if (missingIds.length > 0) {
      throw new NotFoundException(
        `Boletos não encontrados com IDs: ${missingIds.join(', ')}`
      );
    }

    // IMPORTANTE: Preservar a ordem original dos IDs passados
    // Cria um mapa de índices para cada ID na ordem original
    const idIndexMap = new Map<number, number>();
    ids.forEach((id, index) => {
      if (!idIndexMap.has(id)) {
        idIndexMap.set(id, index);
      }
    });

    // Ordena os boletos encontrados de acordo com a ordem original dos IDs
    boletos.sort((a, b) => {
      const indexA = idIndexMap.get(a.id) ?? ids.length;
      const indexB = idIndexMap.get(b.id) ?? ids.length;
      return indexA - indexB;
    });

    return boletos;
  }

  async findOne(id: number): Promise<Boleto> {
    // Atualizar boletos vencidos antes de buscar o boleto específico
    // IMPORTANTE: Para operações em lote (ex: remessa com muitos boletos),
    // chamar atualizarBoletosVencidos() uma vez ANTES do loop, não em cada findOne()
    await this.atualizarBoletosVencidos();
    
    return this.findOneRaw(id);
  }

  async findByContrato(contratoId: number): Promise<Boleto[]> {
    // Atualizar boletos vencidos antes de buscar os boletos do contrato
    await this.atualizarBoletosVencidos();
    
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

    // Lógica especial para liquidação manual com valor_pago
    if (updateBoletoDto.valor_pago !== undefined) {
      console.log(`[BOLETO ${id}] ========== LIQUIDAÇÃO MANUAL ==========`);
      console.log(`[BOLETO ${id}] Recebido valor_pago (centavos): ${updateBoletoDto.valor_pago}`);
      console.log(`[BOLETO ${id}] Recebido valor_pago (reais): R$ ${(updateBoletoDto.valor_pago / 100).toFixed(2)}`);
      console.log(`[BOLETO ${id}] Valor parcela no banco (reais): ${boletoAtual.valor_parcela}`);
      console.log(`[BOLETO ${id}] Valor parcela no banco (centavos): ${Math.round(boletoAtual.valor_parcela * 100)}`);

      // Se não forneceu data_pagamento, usar hoje
      if (!updateBoletoDto.data_pagamento) {
        updateBoletoDto.data_pagamento = new Date().toISOString().split('T')[0];
      }

      // Determinar status automaticamente baseado no valor pago
      if (isPagamentoTotal(updateBoletoDto.valor_pago, boletoAtual.valor_parcela)) {
        console.log(`[BOLETO ${id}] Pagamento TOTAL detectado -> Status: BAIXADO`);
        updateBoletoDto.status = StatusBoleto.BAIXADO;
      } else if (isPagamentoParcial(updateBoletoDto.valor_pago, boletoAtual.valor_parcela)) {
        console.log(`[BOLETO ${id}] Pagamento PARCIAL detectado -> Status: ABERTO_PARCIALMENTE`);
        updateBoletoDto.status = StatusBoleto.ABERTO_PARCIALMENTE;
      } else {
        throw new BadRequestException(
          `Valor pago inválido: deve ser maior que 0`
        );
      }
      console.log(`[BOLETO ${id}] Status final: ${updateBoletoDto.status}`);
      console.log(`[BOLETO ${id}] ========== FIM LIQUIDAÇÃO MANUAL ==========`);
    }

    // Se status mudou para baixado (liquidação manual), definir data_pagamento se não fornecida
    // NOTA: "liquidado" é apenas para retorno CNAB, não deve ser usado em liquidação manual
    if (
      updateBoletoDto.status === StatusBoleto.BAIXADO &&
      !updateBoletoDto.data_pagamento
    ) {
      updateBoletoDto.data_pagamento = new Date()
        .toISOString()
        .split('T')[0];
    }

    // Se status mudou para cancelado ou aberto, limpar data_pagamento e valor_pago
    if (
      updateBoletoDto.status === StatusBoleto.CANCELADO ||
      updateBoletoDto.status === StatusBoleto.ABERTO
    ) {
      if (updateBoletoDto.data_pagamento === undefined) {
        updateBoletoDto.data_pagamento = null as any;
      }
      if (updateBoletoDto.valor_pago === undefined) {
        updateBoletoDto.valor_pago = null as any;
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

    if (updateBoletoDto.valor_pago !== undefined) {
      fields.push('valor_pago = ?');
      // Converter centavos para reais antes de salvar no banco
      const valorPagoEmReais = updateBoletoDto.valor_pago !== null 
        ? updateBoletoDto.valor_pago / 100 
        : null;
      values.push(valorPagoEmReais);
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

    // Sincronizar saldo_devedor quando boleto é liquidado ou tem pagamento (parcial ou total)
    // Precisa sincronizar em qualquer um desses casos:
    // 1. Status LIQUIDADO - liquidação via CNAB
    // 2. Status BAIXADO - liquidação manual total
    // 3. Status ABERTO_PARCIALMENTE - pagamento parcial (valor_pago foi atualizado)
    if (
      updateBoletoDto.status === StatusBoleto.LIQUIDADO ||
      updateBoletoDto.status === StatusBoleto.BAIXADO ||
      updateBoletoDto.status === StatusBoleto.ABERTO_PARCIALMENTE ||
      (updateBoletoDto.valor_pago !== undefined && updateBoletoDto.valor_pago > 0)
    ) {
      console.log(`[SALDO DEVEDOR] Sincronizando após operação no boleto ${id} (status: ${updateBoletoDto.status || boletoAtual.status})`);
      const boletoAtualizado = await this.findOneRaw(id);
      await this.contratosService.sincronizarSaldoDevedor(boletoAtualizado.contrato_id);
    }

    // Retornar boleto atualizado
    return await this.findOne(id);
  }

  async gerarCodigoBarras(id: number): Promise<Boleto> {
    const boleto = await this.findOne(id);
    const provider = this.bancoProviderFactory.getProvider();

    // IMPORTANTE: Nosso número só deve ser gerado quando CNAB for gerado
    // Este método apenas gera código de barras e linha digitável se nosso número já existir
    if (!boleto.nosso_numero) {
      throw new BadRequestException(
        'Nosso número não foi gerado. O nosso número só é gerado automaticamente quando o CNAB (remessa) é gerado.',
      );
    }

    // Gerar código de barras e linha digitável usando o provider
    const codigoBarras = provider.calcularCodigoBarras(boleto);
    const linhaDigitavel = provider.calcularLinhaDigitavel(codigoBarras);

    // Atualizar no banco
    const db = this.databaseService.getDb();
    db.prepare(
      'UPDATE boletos SET codigo_barras = ?, linha_digitavel = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
    ).run(codigoBarras, linhaDigitavel, id);

    // Retornar boleto atualizado
    return await this.findOne(id);
  }

  /**
   * Gera boletos manualmente baseado em filtros
   * @param filtros Filtros para geração (contrato_id, mes/ano, data_vencimento, etc.)
   * @returns Número de boletos gerados
   */
  async gerarBoletosManualmente(filtros: {
    contrato_id?: number;
    contrato_ids?: number[];
    parcelas?: number[];
    boletos_agrupados?: { [contrato_id: number]: number[] };
    mes?: number;
    ano?: number;
    data_vencimento_inicio?: string;
    data_vencimento_fim?: string;
  }): Promise<{ quantidadeGerados: number; boletosIds: number[] }> {
    const db = this.databaseService.getDb();
    const boletosIds: number[] = [];

    // DEBUG: Log dos filtros recebidos
    console.log('🔍 FILTROS RECEBIDOS:', JSON.stringify(filtros, null, 2));

    // Se contrato_id ou contrato_ids foram fornecidos, gerar boletos para esses contratos
    if (filtros.contrato_id || (filtros.contrato_ids && filtros.contrato_ids.length > 0)) {
      const contratoIds = filtros.contrato_id 
        ? [filtros.contrato_id] 
        : (filtros.contrato_ids || []);

      for (const contratoId of contratoIds) {
        // Buscar contrato
        const contrato = db.prepare('SELECT * FROM contratos WHERE id = ?').get(contratoId) as any;
        if (!contrato) {
          throw new NotFoundException(`Contrato com ID ${contratoId} não encontrado`);
        }

        console.log(`\n📋 CONTRATO ENCONTRADO: ID ${contratoId}, Quantidade Parcelas: ${contrato.quantidade_parcelas}`);

        // Determinar quais parcelas devem ser geradas para este contrato
        let parcelasParaGerar: number[] = [];
        
        if (filtros.parcelas && filtros.parcelas.length > 0 && filtros.contrato_id) {
          // Modo contrato único com parcelas específicas
          parcelasParaGerar = filtros.parcelas;
          console.log(`✅ Modo CONTRATO ÚNICO - Parcelas selecionadas: ${parcelasParaGerar.join(', ')}`);
        } else if (filtros.boletos_agrupados && filtros.boletos_agrupados[contratoId] && filtros.boletos_agrupados[contratoId].length > 0) {
          // Modo múltiplos contratos com parcelas agrupadas
          parcelasParaGerar = filtros.boletos_agrupados[contratoId];
          console.log(`✅ Modo MÚLTIPLOS CONTRATOS - Parcelas para contrato ${contratoId}: ${parcelasParaGerar.join(', ')}`);
        } else {
          // Gerar todas as parcelas do contrato (apenas se não houve filtro de seleção)
          parcelasParaGerar = Array.from({ length: contrato.quantidade_parcelas }, (_, i) => i + 1);
          console.log(`⚠️ Nenhum filtro especificado - Gerando TODAS as ${parcelasParaGerar.length} parcelas`);
        }

        console.log(`\n🔄 INICIANDO LOOP - Total de parcelas a processar: ${parcelasParaGerar.length}`);

        // Gerar boletos para o contrato
        // Parse da data base (se houver data_inicio_pagamento usa ela, senão data_assinatura)
        const baseDateStr = contrato.data_inicio_pagamento && String(contrato.data_inicio_pagamento).trim()
          ? contrato.data_inicio_pagamento
          : contrato.data_assinatura;
        const [anoStr, mesStr, diaStr] = baseDateStr.split('-');
        const anoBase = parseInt(anoStr, 10);
        const mesBase = parseInt(mesStr, 10) - 1; // 0-indexed
        const diaBase = parseInt(diaStr, 10);
        // Se data_inicio_pagamento foi informada, usar seu dia como referência; caso contrário usar dia_do_vencimento
        const diaVencimento = contrato.data_inicio_pagamento ? diaBase : contrato.dia_do_vencimento;

        for (const parcela of parcelasParaGerar) {
          console.log(`\n  ➡️ Processando PARCELA ${parcela}...`);
          
          // Validar parcela
          if (parcela < 1 || parcela > contrato.quantidade_parcelas) {
            console.log(`  ❌ PARCELA INVÁLIDA: ${parcela} está fora do intervalo [1-${contrato.quantidade_parcelas}]`);
            continue;
          }

          // Verificar se o boleto para esta parcela específica já existe
          const boletoExistente = db
            .prepare('SELECT id, status FROM boletos WHERE contrato_id = ? AND parcela = ?')
            .get(contratoId, parcela) as { id: number; status: string } | undefined;

          if (boletoExistente && boletoExistente.status !== 'cancelado') {
            // Se o boleto para esta parcela já existe E não está cancelado, pular
            console.log(`  ⏭️ BOLETO JÁ EXISTE: ID ${boletoExistente.id} (status: ${boletoExistente.status}) - PULANDO`);
            continue;
          }
          
          // Se chegou aqui: ou não existe boleto, ou o boleto existente está cancelado (permite novo número)
          if (boletoExistente && boletoExistente.status === 'cancelado') {
            console.log(`  🔄 BOLETO CANCELADO DETECTADO: ID ${boletoExistente.id} - Gerando novo número de boleto`);
          }
          
          console.log(`  ✨ BOLETO NÃO EXISTE - Prosseguindo com geração...`);
          // Criar data baseada na data base. Se foi informada data_inicio_pagamento, ela representa a primeira parcela
          // Para parcela N, usamos mesBase + (parcela - 1)
          const dataVencimento = new Date(anoBase, mesBase + (parcela - 1), 1);

          // Ajustar para o dia desejado, respeitando limites do mês
          const ultimoDiaDoMes = new Date(dataVencimento.getFullYear(), dataVencimento.getMonth() + 1, 0).getDate();
          const diaFinal = Math.min(Number(diaVencimento || 1), ultimoDiaDoMes);
          dataVencimento.setDate(diaFinal);

          const dataVencimentoStr = dataVencimento.toISOString().split('T')[0];
          console.log(`  📅 Data vencimento calculada: ${dataVencimentoStr}`);
          
          // Se há filtros de período, verificar se a data está dentro do intervalo
          if (filtros.data_vencimento_inicio || filtros.data_vencimento_fim) {
            const dentroIntervalo = 
              (!filtros.data_vencimento_inicio || dataVencimentoStr >= filtros.data_vencimento_inicio) &&
              (!filtros.data_vencimento_fim || dataVencimentoStr <= filtros.data_vencimento_fim);
            
            if (!dentroIntervalo) {
              // Data fora do intervalo, pular esta parcela
              console.log(`  ⏭️ Data fora do intervalo [${filtros.data_vencimento_inicio} a ${filtros.data_vencimento_fim}] - PULANDO`);
              continue;
            }
          }

          const valorParcelaAtual = parcela === 1 
            ? (contrato.primeira_parcela ?? contrato.valor_parcela) 
            : contrato.valor_parcela;

          const numeroBoleto = `BOL-${contratoId}-${parcela.toString().padStart(3, '0')}-${Date.now().toString().slice(-8)}`;

          // Buscar cadastro_simplificado_id do cliente (se existir)
          const cadastroSimplificado = db
            .prepare('SELECT id FROM cadastro_simplificado WHERE cadastro_contratual_id = ? LIMIT 1')
            .get(contrato.cliente_id) as { id: number } | undefined;
          const cadastroSimplificadoId = cadastroSimplificado?.id || null;

          console.log(`  💾 INSERINDO BOLETO: ${numeroBoleto} | Parcela: ${parcela} | Valor: R$ ${valorParcelaAtual} | Vencimento: ${dataVencimentoStr}`);

          const result = db
            .prepare(
              `INSERT INTO boletos (
                contrato_id, cliente_id, cadastro_simplificado_id, numero_boleto, parcela,
                valor_parcela, data_vencimento, status
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            )
            .run(
              contratoId,
              contrato.cliente_id,
              cadastroSimplificadoId,
              numeroBoleto,
              parcela,
              valorParcelaAtual,
              dataVencimentoStr,
              'aberto',
            );

          boletosIds.push(result.lastInsertRowid as number);
          console.log(`  ✅ BOLETO INSERIDO COM SUCESSO! ID: ${result.lastInsertRowid}`);
        }
        console.log(`\n✨ CONTRATO ${contratoId} FINALIZADO - ${boletosIds.length} boleto(s) inserido(s)\n`);
      }
    } else if (filtros.mes && filtros.ano) {
      // Gerar boletos para todos os contratos com vencimento no mês/ano especificado
      // Buscar todos os contratos ativos (não excluir contratos que já têm boletos)
      const contratos = db
        .prepare(
          `SELECT * FROM contratos WHERE status = 'ativo'`,
        )
        .all() as any[];

      for (const contrato of contratos) {
        // Base de cálculo: considerar data_inicio_pagamento se informada, senão data_assinatura
        const baseDateStr2 = contrato.data_inicio_pagamento && String(contrato.data_inicio_pagamento).trim()
          ? contrato.data_inicio_pagamento
          : contrato.data_assinatura;
        const [anoStr2, mesStr2] = baseDateStr2.split('-');
        const anoBase = parseInt(anoStr2, 10);
        const mesBase = parseInt(mesStr2, 10) - 1; // 0-indexed
        const diaVencimento = contrato.data_inicio_pagamento ? parseInt(baseDateStr2.split('-')[2], 10) : contrato.dia_do_vencimento;

        for (let parcela = 1; parcela <= contrato.quantidade_parcelas; parcela++) {
          // Verificar se o boleto para esta parcela específica já existe
          const boletoExistente = db
            .prepare('SELECT id, status FROM boletos WHERE contrato_id = ? AND parcela = ?')
            .get(contrato.id, parcela) as { id: number; status: string } | undefined;

          if (boletoExistente && boletoExistente.status !== 'cancelado') {
            // Se o boleto para esta parcela já existe E não está cancelado, pular
            continue;
          }
          
          // Se chegou aqui: ou não existe boleto, ou o boleto existente está cancelado (permite novo número)
          if (boletoExistente && boletoExistente.status === 'cancelado') {
            console.log(`  🔄 [MÊS/ANO] Boleto cancelado ID ${boletoExistente.id} - Gerando novo número`);
          }

          // Criar data baseada na assinatura, mas sempre a partir do próximo mês
          // Para parcela 1: mesBase + 1 (próximo mês), para parcela 2: mesBase + 2, etc.
          const dataVencimento = new Date(anoBase, mesBase + parcela, 1);
          
          // Ajustar para o dia_do_vencimento, respeitando limites do mês
          const ultimoDiaDoMes = new Date(dataVencimento.getFullYear(), dataVencimento.getMonth() + 1, 0).getDate();
          const diaFinal = Math.min(Number(contrato.dia_do_vencimento || 1), ultimoDiaDoMes);
          dataVencimento.setDate(diaFinal);

          if (dataVencimento.getMonth() + 1 === filtros.mes && dataVencimento.getFullYear() === filtros.ano) {
            const valorParcelaAtual = parcela === 1 
              ? (contrato.primeira_parcela ?? contrato.valor_parcela) 
              : contrato.valor_parcela;

            const numeroBoleto = `BOL-${contrato.id}-${parcela.toString().padStart(3, '0')}-${Date.now().toString().slice(-8)}`;

            // Buscar cadastro_simplificado_id do cliente (se existir)
            const cadastroSimplificado = db
              .prepare('SELECT id FROM cadastro_simplificado WHERE cadastro_contratual_id = ? LIMIT 1')
              .get(contrato.cliente_id) as { id: number } | undefined;
            const cadastroSimplificadoId = cadastroSimplificado?.id || null;

            const result = db
              .prepare(
                `INSERT INTO boletos (
                  contrato_id, cliente_id, cadastro_simplificado_id, numero_boleto, parcela,
                  valor_parcela, data_vencimento, status
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
              )
              .run(
                contrato.id,
                contrato.cliente_id,
                cadastroSimplificadoId,
                numeroBoleto,
                parcela,
                valorParcelaAtual,
                dataVencimento.toISOString().split('T')[0],
                'aberto',
              );

            boletosIds.push(result.lastInsertRowid as number);
          }
        }
      }
    } else if (filtros.data_vencimento_inicio || filtros.data_vencimento_fim) {
      // Gerar boletos baseado em intervalo de datas de vencimento
      // Buscar todos os contratos ativos (não excluir contratos que já têm boletos)
      const contratos = db
        .prepare(
          `SELECT * FROM contratos WHERE status = 'ativo'`,
        )
        .all() as any[];

      for (const contrato of contratos) {
        // Base de cálculo: considerar data_inicio_pagamento se informada, senão data_assinatura
        const baseDateStr3 = contrato.data_inicio_pagamento && String(contrato.data_inicio_pagamento).trim()
          ? contrato.data_inicio_pagamento
          : contrato.data_assinatura;
        const [anoStr3, mesStr3, diaStr3] = baseDateStr3.split('-');
        const anoBase3 = parseInt(anoStr3, 10);
        const mesBase3 = parseInt(mesStr3, 10) - 1; // 0-indexed
        const diaVencimento = contrato.data_inicio_pagamento ? parseInt(baseDateStr3.split('-')[2], 10) : contrato.dia_do_vencimento;

        for (let parcela = 1; parcela <= contrato.quantidade_parcelas; parcela++) {
          // Verificar se o boleto para esta parcela específica já existe
          const boletoExistente = db
            .prepare('SELECT id, status FROM boletos WHERE contrato_id = ? AND parcela = ?')
            .get(contrato.id, parcela) as { id: number; status: string } | undefined;

          if (boletoExistente && boletoExistente.status !== 'cancelado') {
            // Se o boleto para esta parcela já existe E não está cancelado, pular
            continue;
          }
          
          // Se chegou aqui: ou não existe boleto, ou o boleto existente está cancelado (permite novo número)
          if (boletoExistente && boletoExistente.status === 'cancelado') {
            console.log(`  🔄 [INTERVALO DATAS] Boleto cancelado ID ${boletoExistente.id} - Gerando novo número`);
          }

          // Criar data baseada na data base; para parcela N usar mesBase + (parcela - 1)
          const dataVencimento = new Date(anoBase3, mesBase3 + (parcela - 1), 1);
          
          // Ajustar para o dia_do_vencimento, respeitando limites do mês
          const ultimoDiaDoMes = new Date(dataVencimento.getFullYear(), dataVencimento.getMonth() + 1, 0).getDate();
          const diaFinal = Math.min(diaVencimento, ultimoDiaDoMes);
          dataVencimento.setDate(diaFinal);

          const dataVencimentoStr = dataVencimento.toISOString().split('T')[0];
          
          // Verificar se a data está no intervalo
          const dentroIntervalo = 
            (!filtros.data_vencimento_inicio || dataVencimentoStr >= filtros.data_vencimento_inicio) &&
            (!filtros.data_vencimento_fim || dataVencimentoStr <= filtros.data_vencimento_fim);

          if (dentroIntervalo) {
            const valorParcelaAtual = parcela === 1 
              ? (contrato.primeira_parcela ?? contrato.valor_parcela) 
              : contrato.valor_parcela;

            const numeroBoleto = `BOL-${contrato.id}-${parcela.toString().padStart(3, '0')}-${Date.now().toString().slice(-8)}`;

            // Buscar cadastro_simplificado_id do cliente (se existir)
            const cadastroSimplificado = db
              .prepare('SELECT id FROM cadastro_simplificado WHERE cadastro_contratual_id = ? LIMIT 1')
              .get(contrato.cliente_id) as { id: number } | undefined;
            const cadastroSimplificadoId = cadastroSimplificado?.id || null;

            const result = db
              .prepare(
                `INSERT INTO boletos (
                  contrato_id, cliente_id, cadastro_simplificado_id, numero_boleto, parcela,
                  valor_parcela, data_vencimento, status
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
              )
              .run(
                contrato.id,
                contrato.cliente_id,
                cadastroSimplificadoId,
                numeroBoleto,
                parcela,
                valorParcelaAtual,
                dataVencimentoStr,
                'aberto',
              );

            boletosIds.push(result.lastInsertRowid as number);
          }
        }
      }
    } else {
      throw new BadRequestException(
        'É necessário fornecer pelo menos um filtro: contrato_id, contrato_ids, mes/ano ou intervalo de datas',
      );
    }

    console.log(`\n${'='.repeat(60)}`);
    console.log(`🎉 PROCESSO FINALIZADO`);
    console.log(`📊 RESULTADO FINAL: ${boletosIds.length} boleto(s) criado(s)`);
    console.log(`${'='.repeat(60)}\n`);

    // NOTA: saldo_devedor será sincronizado apenas quando os boletos forem liquidados
    // (não é sincronizado na criação dos boletos)

    return {
      quantidadeGerados: boletosIds.length,
      boletosIds,
    };
  }


  /**
   * Gerar boletos para o contrato baseado no dia do vencimento definido
   * Os vencimentos serão do dia especificado de cada mês, começando a partir do próximo mês após a assinatura
   */
  async gerarBoletosComDiaVencimento(contratoId: number): Promise<void> {
    const db = this.databaseService.getDb();

    const contrato = db.prepare('SELECT * FROM contratos WHERE id = ?').get(contratoId) as any;

    if (!contrato) {
      throw new NotFoundException(`Contrato com ID ${contratoId} não encontrado`);
    }

    if(!contrato.dia_do_vencimento) {
      throw new BadRequestException(`Contrato com ID ${contratoId} não possui dia de vencimento definido`);
    }

    // Base de cálculo: usar `data_inicio_pagamento` se fornecida, senão `data_assinatura`
    const baseDateStr = contrato.data_inicio_pagamento && String(contrato.data_inicio_pagamento).trim()
      ? contrato.data_inicio_pagamento
      : contrato.data_assinatura;

    if (!baseDateStr) {
      throw new BadRequestException(`Contrato com ID ${contratoId} não possui data de assinatura ou data de início de pagamento definida`);
    }

    // Parse da data base (YYYY-MM-DD) evitando conversão de timezone
    const [anoStr, mesStr, diaStr] = baseDateStr.split('-');
    const anoBase = parseInt(anoStr, 10);
    const mesBase = parseInt(mesStr, 10) - 1; // 0-indexed
    const diaBase = parseInt(diaStr, 10);

    // Se data_inicio_pagamento foi informada, usar seu dia como referência e começar pela própria data (offset 0)
    // Caso contrário, manter comportamento antigo: início no próximo mês usando dia_do_vencimento (offset 1)
    const usandoDataInicio = Boolean(contrato.data_inicio_pagamento && String(contrato.data_inicio_pagamento).trim());
    const diaVencimento = usandoDataInicio ? diaBase : (contrato.dia_do_vencimento || 1);
    const inicioOffset = usandoDataInicio ? 0 : 1;

    // Gerar boletos para cada parcela do boleto
    for (let parcela = 1; parcela <= contrato.quantidade_parcelas; parcela++) {
      // Criar data baseada na data base; para parcela N usamos mesBase + inicioOffset + (parcela - 1)
      const dataVencimento = new Date(anoBase, mesBase + inicioOffset + (parcela - 1), 1);

      // Ajustar para o dia desejado, respeitando limites do mês
      const ultimoDiaDoMes = new Date(dataVencimento.getFullYear(), dataVencimento.getMonth() + 1, 0).getDate();
      const diaFinal = Math.min(diaVencimento, ultimoDiaDoMes);
      dataVencimento.setDate(diaFinal);

      const dataVencimentoStr = dataVencimento.toISOString().split('T')[0];

      // Valor da parcela (primeira usa "primeira_parcela", demais usam "valor_parcela")
      const valorParcela = parcela === 1
        ? (contrato.primeira_parcela ?? contrato.valor_parcela)
        : contrato.valor_parcela;

      // Usar "parcela" que é o parâmetro do loop (1..N), não recalcular baseado na data
      const boletoExistente = db
        .prepare('SELECT id, status FROM boletos WHERE contrato_id = ? AND parcela = ?')
        .get(contratoId, parcela) as { id: number; status: string } | undefined;

      if (boletoExistente && boletoExistente.status !== 'cancelado') {
        // Se o boleto para esta parcela já existe E não está cancelado, pular
        continue;
      }
      
      // Se chegou aqui: ou não existe boleto, ou o boleto existente está cancelado (permite novo número)
      if (boletoExistente && boletoExistente.status === 'cancelado') {
        console.log(`  🔄 [DIA VENCIMENTO] Boleto cancelado ID ${boletoExistente.id} - Gerando novo número`);
      }

      const numeroBoleto = `BOL-${contratoId}-${parcela.toString().padStart(3, '0')}-${Date.now().toString().slice(-8)}`;

      // Buscar cadastro_simplificado_id do cliente (se existir)
      const cadastroSimplificado = db
        .prepare('SELECT id FROM cadastro_simplificado WHERE cadastro_contratual_id = ? LIMIT 1')
        .get(contrato.cliente_id) as { id: number } | undefined;
      const cadastroSimplificadoId = cadastroSimplificado?.id || null;

      db.prepare(
        `INSERT INTO boletos (
          contrato_id, cliente_id, cadastro_simplificado_id, numero_boleto, parcela,
          valor_parcela, data_vencimento, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        contratoId,
        contrato.cliente_id,
        cadastroSimplificadoId,
        numeroBoleto,
        parcela,
        valorParcela,
        dataVencimentoStr,
        'aberto',
      );
    }

    // ✅ Sincronizar saldo_devedor após gerar boletos com dia de vencimento
    await this.contratosService.sincronizarSaldoDevedor(contratoId);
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
        StatusBoleto.BAIXADO, // Liquidação manual (pagamento total)
        StatusBoleto.ABERTO_PARCIALMENTE, // Pagamento parcial
        StatusBoleto.CANCELADO,
        StatusBoleto.VENCIDO,
      ],
      [StatusBoleto.ABERTO_PARCIALMENTE]: [
        StatusBoleto.BAIXADO,         // Completar pagamento
        StatusBoleto.ABERTO_PARCIALMENTE, // Atualizar valor pago
        StatusBoleto.ABERTO,          // Reverter pagamento parcial (admin)
        StatusBoleto.CANCELADO,
      ],
      [StatusBoleto.LIQUIDADO]: [], // ✅ Não pode cancelar boletos liquidados por CNAB
      [StatusBoleto.BAIXADO]: [StatusBoleto.CANCELADO], // ✅ Pode cancelar se foi baixa manual (usuário pode se arrepender)
      [StatusBoleto.CANCELADO]: [], // Sem transição permitida
      [StatusBoleto.VENCIDO]: [
        StatusBoleto.BAIXADO,
        StatusBoleto.ABERTO_PARCIALMENTE,
        StatusBoleto.ABERTO,          // Reabrir boleto vencido (admin correção)
        StatusBoleto.CANCELADO,
      ], // Vencido pode ser baixado manualmente ou pago parcialmente
    };


    if (!transicoesPermitidas[statusAtual]?.includes(novoStatus)) {
      throw new BadRequestException(
        `Transição de status inválida: não é possível alterar de '${statusAtual}' para '${novoStatus}'`,
      );
    }
  }

  async remove(id: number): Promise<void> {
    // Validar existência
    await this.findOne(id);

    const db = this.databaseService.getDb();

    // Verificar se o boleto está em alguma remessa CNAB
    const remessaBoleto = db
      .prepare('SELECT remessa_id FROM remessa_boletos WHERE boleto_id = ?')
      .get(id) as { remessa_id: number } | undefined;

    if (remessaBoleto) {
      throw new BadRequestException(
        'Não é possível excluir boleto que já foi incluído em uma remessa CNAB',
      );
    }

    // Excluir do banco
    db.prepare('DELETE FROM boletos WHERE id = ?').run(id);
  }

}
