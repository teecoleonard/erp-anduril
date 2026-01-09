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
  data_minuta: string;
  saldo_financiado: number;
  valor_parcela: number;
  corretor?: string;
  taxa: number;
  valor_entrada?: number;
  prazo: number;
  prazo_nominal: number;
  vencimento?: string;
  primeira_parcela?: number;
  saldo_devedor: number;
  valor_total: number;
  quantidade_parcelas: number;
  status: StatusContrato;
  created_at: string;
  updated_at: string;
}

@Injectable()
export class ContratosService {
  constructor(
    private readonly databaseService: DatabaseService,
    private readonly cadastroContratualService: CadastroContratualService,
    private readonly terrenosService: TerrenosService,
  ) {}

  async create(createContratoDto: CreateContratoDto): Promise<Contrato> {
    const db = this.databaseService.getDb();

    // Validar se cliente existe (CPF será buscado via JOIN quando necessário)
    const cliente = await this.cadastroContratualService.findOne(createContratoDto.cliente_id);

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

    // Calcular valores
    const valorEntrada = createContratoDto.valor_entrada || 0;
    const saldoFinanciado = createContratoDto.valor_total - valorEntrada;
    // Arredondar valor_parcela para 2 casas decimais (moeda)
    const valorParcela = Math.round((saldoFinanciado / createContratoDto.quantidade_parcelas) * 100) / 100;
    const prazo = createContratoDto.prazo || createContratoDto.quantidade_parcelas;
    const primeiraParcela = createContratoDto.primeira_parcela ?? valorParcela;
    const taxa = createContratoDto.taxa || 0;
    
    // data_minuta será a data atual (automático)
    const dataMinuta = new Date().toISOString().split('T')[0];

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
          // saldo_devedor inicialmente = saldo_financiado
          // prazo_nominal inicialmente = quantidade_parcelas
          const result = db
            .prepare(
              `INSERT INTO contratos (
                cliente_id, terreno_id, numero_contrato, data_minuta,
                saldo_financiado, valor_parcela, corretor, taxa, valor_entrada,
                prazo, prazo_nominal, vencimento, primeira_parcela, saldo_devedor,
                valor_total, quantidade_parcelas, status
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            )
            .run(
              createContratoDto.cliente_id,
              createContratoDto.terreno_id,
              numeroContrato,
              dataMinuta,
              saldoFinanciado,
              valorParcela,
              createContratoDto.corretor ?? null,
              taxa,
              valorEntrada ?? null,
              prazo,
              createContratoDto.quantidade_parcelas, // prazo_nominal inicial = quantidade_parcelas
              createContratoDto.vencimento ?? null,
              primeiraParcela,
              saldoFinanciado, // saldo_devedor inicial = saldo_financiado
              createContratoDto.valor_total,
              createContratoDto.quantidade_parcelas,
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
      // Usar data_minuta como base para cálculo de vencimentos
      // Usar primeira_parcela para o valor da primeira parcela, depois valor_parcela
      this.gerarBoletosSync(
        db,
        contratoId,
        createContratoDto.cliente_id,
        dataMinuta,
        createContratoDto.quantidade_parcelas,
        valorParcela,
        primeiraParcela,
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
    
    // Atualizar status para inadimplente se houver boletos vencidos há mais de 7 dias
    // IMPORTANTE: Fazer ANTES de buscar a lista para garantir que os dados retornados estejam atualizados
    await this.atualizarStatusInadimplente();

    // Buscar contratos após atualização do status para garantir dados atualizados
    const contratos = db
      .prepare(
        `SELECT 
          c.*,
          cc.nome_completo as cliente_nome,
          cc.cpf_cnpj
        FROM contratos c
        INNER JOIN cadastro_contratual cc ON c.cliente_id = cc.id
        ORDER BY c.data_minuta DESC`,
      )
      .all() as Contrato[];

    return contratos;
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
    const contrato = db
      .prepare(
        `SELECT 
          c.*,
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
    
    if (updateContratoDto.vencimento !== undefined) {
      fields.push('vencimento = ?');
      values.push(updateContratoDto.vencimento ?? null);
    }
    
    if (updateContratoDto.primeira_parcela !== undefined) {
      fields.push('primeira_parcela = ?');
      values.push(updateContratoDto.primeira_parcela ?? null);
    }
    
    if (updateContratoDto.status !== undefined) {
      fields.push('status = ?');
      values.push(updateContratoDto.status);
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
    dataMinuta: string,
    quantidadeParcelas: number,
    valorParcela: number,
    primeiraParcela: number,
  ): Promise<void> {
    const db = this.databaseService.getDb();
    this.gerarBoletosSync(db, contratoId, clienteId, dataMinuta, quantidadeParcelas, valorParcela, primeiraParcela);
  }

  /**
   * Versão síncrona de gerarBoletos para uso dentro de transações
   */
  private gerarBoletosSync(
    db: ReturnType<typeof this.databaseService.getDb>,
    contratoId: number,
    clienteId: number,
    dataMinuta: string,
    quantidadeParcelas: number,
    valorParcela: number,
    primeiraParcela: number,
  ): void {
    const dataBase = new Date(dataMinuta);
    const diaBase = dataBase.getDate(); // Dia do mês da data minuta

    for (let parcela = 1; parcela <= quantidadeParcelas; parcela++) {
      // Calcular data de vencimento (mensal a partir da data minuta)
      // Usar uma abordagem segura que evita overflow de datas
      const dataVencimento = new Date(dataBase);

      // Adicionar meses de forma segura
      const mesBase = dataVencimento.getMonth(); // 0-11 (Janeiro = 0, Dezembro = 11)
      const anoBase = dataVencimento.getFullYear();
      const mesAlvo = mesBase + parcela;
      
      // Calcular mês final (0-11) e ano final
      // CORREÇÃO: A primeira parcela (parcela = 1) deve ser no mesmo mês da data base
      // Então subtraímos 1 de mesAlvo antes de calcular o módulo
      // Exemplo: mesBase = 0 (Janeiro), parcela = 1, mesAlvo = 1 -> mesFinal = 0 (Janeiro)
      // Exemplo: mesBase = 0 (Janeiro), parcela = 12, mesAlvo = 12 -> mesFinal = 11 (Dezembro)
      const mesFinal = (mesAlvo - 1) % 12;
      const anoFinal = anoBase + Math.floor((mesAlvo - 1) / 12);

      // Criar data no primeiro dia do mês alvo
      dataVencimento.setFullYear(anoFinal, mesFinal, 1);

      // Obter o último dia do mês alvo
      const ultimoDiaDoMes = new Date(anoFinal, mesFinal + 1, 0).getDate();

      // Usar o dia base, mas se não existir no mês alvo, usar o último dia do mês
      const diaFinal = Math.min(diaBase, ultimoDiaDoMes);

      dataVencimento.setDate(diaFinal);

      // Usar primeira_parcela para a primeira parcela, depois valor_parcela
      const valorParcelaAtual = parcela === 1 ? primeiraParcela : valorParcela;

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
        valorParcelaAtual,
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
