import { Injectable, Inject, OnModuleInit } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { DatabaseService } from '../database/database.service';
import { BoletosService } from '../boletos/boletos.service';
import { ConfigService } from '../config/config.service';
import { LoggerService } from '../common/logger/logger.service';
import { ExportacaoGateway } from './exportacao.gateway';
import * as XLSX from 'xlsx';
import * as fs from 'fs';
import * as fsPromises from 'fs/promises';
import * as path from 'path';

@Injectable()
export class ExportacaoService implements OnModuleInit {
  private ultimaAtualizacao: Map<string, number> = new Map();
  private ultimaExportacao: Date = new Date();

  constructor(
    private readonly databaseService: DatabaseService,
    private readonly boletosService: BoletosService,
    @Inject(ConfigService)
    private readonly configService: ConfigService,
    @Inject(LoggerService)
    private readonly logger: LoggerService,
    private readonly exportacaoGateway: ExportacaoGateway,
  ) {}

  async onModuleInit() {
    // Inicializar exportação automática se pasta estiver configurada
    const pasta = this.configService.getExportacaoPasta();
    if (pasta) {
      this.logger.log(`Exportação automática ativada. Pasta: ${pasta}`, 'ExportacaoService');
      // Fazer exportação inicial
      try {
        await this.exportarTodosAutomaticamente();
      } catch (error) {
        this.logger.error(
          `Erro ao inicializar exportação automática: ${error instanceof Error ? error.message : String(error)}`,
          'ExportacaoService',
        );
        // Continuar com inicialização mesmo se exportação falhar
      }
    }
  }

  /**
   * Formata data de YYYY-MM-DD para DD/MM/YYYY (PT-BR)
   */
  private formatarDataPTBR(data: string | null | undefined): string | null {
    if (!data) return null;
    try {
      const [ano, mes, dia] = data.split('-');
      if (ano && mes && dia) {
        return `${dia}/${mes}/${ano}`;
      }
      return data; // Retorna original se não conseguir formatar
    } catch {
      return data; // Retorna original em caso de erro
    }
  }

  /**
   * Calcula a largura das colunas baseada no conteúdo real
   * @param worksheet - Planilha do XLSX
   * @param dados - Array de objetos com os dados
   * @param minWidth - Largura mínima (padrão: 10)
   * @param maxWidth - Largura máxima (padrão: 50)
   */
  private calcularLarguraColunas(
    worksheet: XLSX.WorkSheet,
    dados: any[],
    minWidth: number = 10,
    maxWidth: number = 50,
  ): void {
    if (!dados || dados.length === 0) return;

    const colunas = Object.keys(dados[0]);
    const larguras: { wch: number }[] = [];

    colunas.forEach((coluna, index) => {
      // Largura do cabeçalho (nome da coluna)
      let largura = coluna.length;

      // Verificar largura do conteúdo em todas as linhas
      dados.forEach((linha) => {
        const valor = linha[coluna];
        if (valor !== null && valor !== undefined) {
          const valorStr = String(valor);
          largura = Math.max(largura, valorStr.length);
        }
      });

      // Aplicar minWidth e maxWidth
      largura = Math.min(maxWidth, Math.max(minWidth, largura));
      larguras.push({ wch: largura });
    });

    worksheet['!cols'] = larguras;
  }

  async exportarClientes(): Promise<Buffer> {
    const db = this.databaseService.getDb();
    const clientes = db
      .prepare('SELECT * FROM cadastro_contratual ORDER BY nome_completo ASC')
      .all() as any[];

    // Usar os dados diretamente com os nomes das colunas do banco
    const dados = clientes.map((cliente) => ({
      id: cliente.id,
      nome_completo: cliente.nome_completo,
      nacionalidade: cliente.nacionalidade || null,
      estado_civil: cliente.estado_civil || null,
      profissao: cliente.profissao || null,
      data_de_nascimento: cliente.data_de_nascimento || null,
      naturalidade: cliente.naturalidade || null,
      nome_do_pai: cliente.nome_do_pai || null,
      nome_da_mae: cliente.nome_da_mae || null,
      rg: cliente.rg || null,
      orgao_emissor: cliente.orgao_emissor || null,
      cpf_cnpj: cliente.cpf_cnpj,
      endereco_completo: cliente.endereco_completo || null,
      bairro: cliente.bairro || null,
      cidade: cliente.cidade || null,
      uf: cliente.uf || null,
      cep: cliente.cep || null,
      email: cliente.email || null,
      telefone: cliente.telefone || null,
      nome_do_conjuge: cliente.nome_do_conjuge || null,
      data_do_casamento: cliente.data_do_casamento || null,
      regime_de_bens: cliente.regime_de_bens || null,
      livro_do_casamento: cliente.livro_do_casamento || null,
      folhas: cliente.folhas || null,
      termo_matricula: cliente.termo_matricula || null,
      cartorio_do_casamento: cliente.cartorio_do_casamento || null,
      regime_diferente_de_comunhao_parcial: cliente.regime_diferente_de_comunhao_parcial || null,
      escritura_de_pacto_antenupcial: cliente.escritura_de_pacto_antenupcial || null,
      dados_de_registro_do_pacto: cliente.dados_de_registro_do_pacto || null,
      uniao_estavel: cliente.uniao_estavel || null,
      dados_da_escritura_publica_de_uniao_estavel: cliente.dados_da_escritura_publica_de_uniao_estavel || null,
      cpf_do_conjuge_companheiro: cliente.cpf_do_conjuge_companheiro || null,
      rg_do_conjuge_companheiro: cliente.rg_do_conjuge_companheiro || null,
      orgao_emissor_do_conjuge_companheiro: cliente.orgao_emissor_do_conjuge_companheiro || null,
      profissao_do_conjuge_companheiro: cliente.profissao_do_conjuge_companheiro || null,
      data_de_nascimento_do_conjuge_companheiro: cliente.data_de_nascimento_do_conjuge_companheiro || null,
      naturalidade_do_conjuge_companheiro: cliente.naturalidade_do_conjuge_companheiro || null,
      email_do_conjuge_companheiro: cliente.email_do_conjuge_companheiro || null,
      telefone_do_conjuge_companheiro: cliente.telefone_do_conjuge_companheiro || null,
      created_at: cliente.created_at || null,
      updated_at: cliente.updated_at || null,
    }));

    const workbook = XLSX.utils.book_new();
    const worksheet = XLSX.utils.json_to_sheet(dados);
    
    // Ajustar largura das colunas automaticamente baseado no conteúdo
    this.calcularLarguraColunas(worksheet, dados);

    XLSX.utils.book_append_sheet(workbook, worksheet, 'Clientes');
    return XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
  }

  async exportarTerrenos(): Promise<Buffer> {
    const db = this.databaseService.getDb();
    const terrenos = db
      .prepare('SELECT * FROM terrenos ORDER BY matricula ASC')
      .all() as any[];

    // Usar os dados diretamente com os nomes das colunas do banco
    const dados = terrenos.map((terreno) => ({
      id: terreno.id,
      matricula: terreno.matricula,
      descricao: terreno.descricao || null,
      lote: terreno.lote || null,
      quadra: terreno.quadra || null,
      area: terreno.area ?? null,
      logradouro: terreno.logradouro || null,
      preco: terreno.preco ?? null,
      condicoes_pagamento: terreno.condicoes_pagamento || null,
      status: terreno.status,
      created_at: terreno.created_at || null,
      updated_at: terreno.updated_at || null,
    }));

    const workbook = XLSX.utils.book_new();
    const worksheet = XLSX.utils.json_to_sheet(dados);
    
    // Ajustar largura das colunas automaticamente baseado no conteúdo
    this.calcularLarguraColunas(worksheet, dados);

    XLSX.utils.book_append_sheet(workbook, worksheet, 'Terrenos');
    return XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
  }

  async exportarContratos(): Promise<Buffer> {
    const db = this.databaseService.getDb();
    const contratos = db
      .prepare(`
        SELECT 
          c.id, c.cliente_id, c.terreno_id, c.numero_contrato, c.data_assinatura,
          c.valor_total, c.valor_entrada, c.saldo_financiado, c.valor_parcela,
          c.corretor, c.taxa, c.prazo, c.prazo_nominal, c.data_vencimento,
          c.primeira_parcela, c.saldo_devedor, c.quantidade_parcelas, c.status,
          c.contrato_especial, c.created_at, c.updated_at,
          cc.nome_completo as cliente_nome,
          cc.cpf_cnpj
        FROM contratos c
        LEFT JOIN cadastro_contratual cc ON c.cliente_id = cc.id
        ORDER BY c.numero_contrato ASC
      `)
      .all() as any[];

    // Usar os dados diretamente com os nomes das colunas do banco
    const dados = contratos.map((contrato) => ({
      id: contrato.id,
      cliente_id: contrato.cliente_id,
      terreno_id: contrato.terreno_id,
      cliente_nome: contrato.cliente_nome || null,
      cpf_cnpj: contrato.cpf_cnpj || null,
      numero_contrato: contrato.numero_contrato,
      data_assinatura: this.formatarDataPTBR(contrato.data_assinatura),
      valor_total: contrato.valor_total,
      valor_entrada: contrato.valor_entrada ?? null,
      saldo_financiado: contrato.saldo_financiado,
      valor_parcela: contrato.valor_parcela,
      corretor: contrato.corretor || null,
      taxa: contrato.taxa ?? null,
      prazo: contrato.prazo,
      prazo_nominal: contrato.prazo_nominal,
      data_vencimento: this.formatarDataPTBR(contrato.data_vencimento),
      primeira_parcela: contrato.primeira_parcela ?? null,
      saldo_devedor: contrato.saldo_devedor,
      quantidade_parcelas: contrato.quantidade_parcelas,
      status: contrato.status,
      created_at: contrato.created_at || null,
      updated_at: contrato.updated_at || null,
    }));

    const workbook = XLSX.utils.book_new();
    const worksheet = XLSX.utils.json_to_sheet(dados);
    
    // Ajustar largura das colunas automaticamente baseado no conteúdo
    this.calcularLarguraColunas(worksheet, dados);

    XLSX.utils.book_append_sheet(workbook, worksheet, 'Contratos');
    return XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
  }

  async exportarBoletos(filtros?: any): Promise<Buffer> {
    const boletos = await this.boletosService.findAll(filtros);

    // Usar os dados diretamente com os nomes das colunas do banco
    const dados = boletos.map((boleto) => ({
      id: boleto.id,
      contrato_id: boleto.contrato_id,
      cliente_id: boleto.cliente_id,
      cadastro_simplificado_id: boleto.cadastro_simplificado_id ?? null,
      numero_boleto: boleto.numero_boleto,
      nosso_numero: boleto.nosso_numero || null,
      parcela: boleto.parcela,
      valor_parcela: boleto.valor_parcela,
      data_vencimento: this.formatarDataPTBR(boleto.data_vencimento),
      data_pagamento: this.formatarDataPTBR(boleto.data_pagamento),
      status: boleto.status,
      codigo_barras: boleto.codigo_barras || null,
      linha_digitavel: boleto.linha_digitavel || null,
      observacoes: boleto.observacoes || null,
      created_at: boleto.created_at || null,
      updated_at: boleto.updated_at || null,
    }));

    const workbook = XLSX.utils.book_new();
    const worksheet = XLSX.utils.json_to_sheet(dados);
    
    // Ajustar largura das colunas automaticamente baseado no conteúdo
    this.calcularLarguraColunas(worksheet, dados);

    XLSX.utils.book_append_sheet(workbook, worksheet, 'Boletos');
    return XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
  }

  async exportarRelatorioCompleto(): Promise<Buffer> {
    const db = this.databaseService.getDb();
    const workbook = XLSX.utils.book_new();

    // Clientes - usar nomes das colunas do banco (incluindo todos os campos do cônjuge)
    const clientes = db
      .prepare('SELECT * FROM cadastro_contratual ORDER BY nome_completo ASC')
      .all() as any[];
    const clientesData = clientes.map((c) => ({
      id: c.id,
      nome_completo: c.nome_completo,
      nacionalidade: c.nacionalidade || null,
      estado_civil: c.estado_civil || null,
      profissao: c.profissao || null,
      data_de_nascimento: c.data_de_nascimento || null,
      naturalidade: c.naturalidade || null,
      nome_do_pai: c.nome_do_pai || null,
      nome_da_mae: c.nome_da_mae || null,
      rg: c.rg || null,
      orgao_emissor: c.orgao_emissor || null,
      cpf_cnpj: c.cpf_cnpj,
      endereco_completo: c.endereco_completo || null,
      bairro: c.bairro || null,
      cidade: c.cidade || null,
      uf: c.uf || null,
      cep: c.cep || null,
      email: c.email || null,
      telefone: c.telefone || null,
      nome_do_conjuge: c.nome_do_conjuge || null,
      data_do_casamento: c.data_do_casamento || null,
      regime_de_bens: c.regime_de_bens || null,
      livro_do_casamento: c.livro_do_casamento || null,
      folhas: c.folhas || null,
      termo_matricula: c.termo_matricula || null,
      cartorio_do_casamento: c.cartorio_do_casamento || null,
      regime_diferente_de_comunhao_parcial: c.regime_diferente_de_comunhao_parcial || null,
      escritura_de_pacto_antenupcial: c.escritura_de_pacto_antenupcial || null,
      dados_de_registro_do_pacto: c.dados_de_registro_do_pacto || null,
      uniao_estavel: c.uniao_estavel || null,
      dados_da_escritura_publica_de_uniao_estavel: c.dados_da_escritura_publica_de_uniao_estavel || null,
      cpf_do_conjuge_companheiro: c.cpf_do_conjuge_companheiro || null,
      rg_do_conjuge_companheiro: c.rg_do_conjuge_companheiro || null,
      orgao_emissor_do_conjuge_companheiro: c.orgao_emissor_do_conjuge_companheiro || null,
      profissao_do_conjuge_companheiro: c.profissao_do_conjuge_companheiro || null,
      data_de_nascimento_do_conjuge_companheiro: c.data_de_nascimento_do_conjuge_companheiro || null,
      naturalidade_do_conjuge_companheiro: c.naturalidade_do_conjuge_companheiro || null,
      email_do_conjuge_companheiro: c.email_do_conjuge_companheiro || null,
      telefone_do_conjuge_companheiro: c.telefone_do_conjuge_companheiro || null,
      created_at: c.created_at || null,
      updated_at: c.updated_at || null,
    }));
    const clientesSheet = XLSX.utils.json_to_sheet(clientesData);
    this.calcularLarguraColunas(clientesSheet, clientesData);
    XLSX.utils.book_append_sheet(workbook, clientesSheet, 'Clientes');

    // Terrenos - usar nomes das colunas do banco
    const terrenos = db
      .prepare('SELECT * FROM terrenos ORDER BY matricula ASC')
      .all() as any[];
    const terrenosData = terrenos.map((t) => ({
      id: t.id,
      matricula: t.matricula,
      descricao: t.descricao || null,
      lote: t.lote || null,
      quadra: t.quadra || null,
      area: t.area ?? null,
      logradouro: t.logradouro || null,
      preco: t.preco,
      condicoes_pagamento: t.condicoes_pagamento || null,
      status: t.status,
      created_at: t.created_at || null,
      updated_at: t.updated_at || null,
    }));
    const terrenosSheet = XLSX.utils.json_to_sheet(terrenosData);
    this.calcularLarguraColunas(terrenosSheet, terrenosData);
    XLSX.utils.book_append_sheet(workbook, terrenosSheet, 'Terrenos');

    // Contratos - usar nomes das colunas do banco (com JOIN para obter dados do cliente)
    const contratos = db
      .prepare(`
        SELECT 
          c.id, c.cliente_id, c.terreno_id, c.numero_contrato, c.data_assinatura,
          c.valor_total, c.valor_entrada, c.saldo_financiado, c.valor_parcela,
          c.corretor, c.taxa, c.prazo, c.prazo_nominal, c.data_vencimento,
          c.primeira_parcela, c.saldo_devedor, c.quantidade_parcelas, c.status,
          c.contrato_especial, c.created_at, c.updated_at,
          cc.nome_completo as cliente_nome,
          cc.cpf_cnpj
        FROM contratos c
        LEFT JOIN cadastro_contratual cc ON c.cliente_id = cc.id
        ORDER BY c.numero_contrato ASC
      `)
      .all() as any[];
    const contratosData = contratos.map((c) => ({
      id: c.id,
      cliente_id: c.cliente_id,
      terreno_id: c.terreno_id,
      cliente_nome: c.cliente_nome || null,
      cpf_cnpj: c.cpf_cnpj || null,
      numero_contrato: c.numero_contrato,
      data_assinatura: this.formatarDataPTBR(c.data_assinatura),
      valor_total: c.valor_total,
      valor_entrada: c.valor_entrada ?? null,
      saldo_financiado: c.saldo_financiado,
      valor_parcela: c.valor_parcela,
      corretor: c.corretor || null,
      taxa: c.taxa ?? null,
      prazo: c.prazo,
      prazo_nominal: c.prazo_nominal,
      data_vencimento: this.formatarDataPTBR(c.data_vencimento),
      primeira_parcela: c.primeira_parcela ?? null,
      saldo_devedor: c.saldo_devedor,
      quantidade_parcelas: c.quantidade_parcelas,
      status: c.status,
      contrato_especial: c.contrato_especial,
      dia_do_vencimento: c.dia_do_vencimento || null,
      created_at: c.created_at || null,
      updated_at: c.updated_at || null,
    }));
    const contratosSheet = XLSX.utils.json_to_sheet(contratosData);
    this.calcularLarguraColunas(contratosSheet, contratosData);
    XLSX.utils.book_append_sheet(workbook, contratosSheet, 'Contratos');

    // Boletos - usar nomes das colunas do banco
    const boletos = await this.boletosService.findAll();
    const boletosData = boletos.map((b) => ({
      id: b.id,
      contrato_id: b.contrato_id,
      cliente_id: b.cliente_id,
      cadastro_simplificado_id: b.cadastro_simplificado_id ?? null,
      numero_boleto: b.numero_boleto,
      nosso_numero: b.nosso_numero || null,
      parcela: b.parcela,
      valor_parcela: b.valor_parcela,
      data_vencimento: this.formatarDataPTBR(b.data_vencimento),
      data_pagamento: this.formatarDataPTBR(b.data_pagamento),
      status: b.status,
      codigo_barras: b.codigo_barras || null,
      linha_digitavel: b.linha_digitavel || null,
      observacoes: b.observacoes || null,
      created_at: b.created_at || null,
      updated_at: b.updated_at || null,
    }));
    const boletosSheet = XLSX.utils.json_to_sheet(boletosData);
    this.calcularLarguraColunas(boletosSheet, boletosData);
    XLSX.utils.book_append_sheet(workbook, boletosSheet, 'Boletos');

    // Remessas CNAB - usar nomes das colunas do banco
    const remessas = db
      .prepare('SELECT * FROM remessas_cnab ORDER BY data_geracao DESC, id DESC')
      .all() as any[];
    const remessasData = remessas.map((r) => ({
      id: r.id,
      numero_remessa: r.numero_remessa,
      data_geracao: this.formatarDataPTBR(r.data_geracao),
      quantidade_boletos: r.quantidade_boletos,
      valor_total: r.valor_total,
      status: r.status,
      arquivo_gerado: r.arquivo_gerado || null,
      observacoes: r.observacoes || null,
      created_at: r.created_at || null,
      updated_at: r.updated_at || null,
    }));
    const remessasSheet = XLSX.utils.json_to_sheet(remessasData);
    this.calcularLarguraColunas(remessasSheet, remessasData);
    XLSX.utils.book_append_sheet(workbook, remessasSheet, 'Remessas CNAB');

    // Retornos CNAB - usar nomes das colunas do banco
    const retornos = db
      .prepare('SELECT * FROM retornos_cnab ORDER BY data_processamento DESC, id DESC')
      .all() as any[];
    const retornosData = retornos.map((r) => ({
      id: r.id,
      remessa_id: r.remessa_id ?? null,
      numero_retorno: r.numero_retorno,
      data_processamento: this.formatarDataPTBR(r.data_processamento),
      quantidade_registros: r.quantidade_registros,
      quantidade_aceitos: r.quantidade_aceitos,
      quantidade_rejeitados: r.quantidade_rejeitados,
      arquivo_processado: r.arquivo_processado || null,
      observacoes: r.observacoes || null,
      created_at: r.created_at || null,
    }));
    const retornosSheet = XLSX.utils.json_to_sheet(retornosData);
    this.calcularLarguraColunas(retornosSheet, retornosData);
    XLSX.utils.book_append_sheet(workbook, retornosSheet, 'Retornos CNAB');

    return XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
  }

  /**
   * Salva arquivo Excel automaticamente na pasta configurada
   */
  private async salvarArquivoExcel(nomeArquivo: string, buffer: Buffer): Promise<void> {
    const pasta = this.configService.getExportacaoPasta();
    if (!pasta) {
      return; // Pasta não configurada, não salva
    }

    try {
      // Garantir que a pasta existe
      if (!fs.existsSync(pasta)) {
        await fsPromises.mkdir(pasta, { recursive: true });
      }

      const caminhoArquivo = path.join(pasta, nomeArquivo);
      await fsPromises.writeFile(caminhoArquivo, buffer);
      this.logger.log(`Arquivo Excel salvo: ${caminhoArquivo}`, 'ExportacaoService');
      
      // Emitir evento de sucesso
      this.exportacaoGateway.emitSuccess(`Excel atualizado com sucesso: ${nomeArquivo}`);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      this.logger.error(
        `Erro ao salvar arquivo Excel: ${errorMessage}`,
        'ExportacaoService',
      );
      
      // Verificar se é erro de arquivo aberto/bloqueado
      if (errorMessage.includes('EBUSY') || errorMessage.includes('resource busy') || errorMessage.includes('locked')) {
        this.exportacaoGateway.emitError(
          'Não foi possível atualizar o Excel pois o arquivo está aberto',
          'Feche o arquivo Excel e aguarde alguns minutos para que o sistema tente novamente automaticamente, ou reinicie o sistema.'
        );
      } else {
        this.exportacaoGateway.emitError(
          'Erro ao atualizar arquivo Excel',
          errorMessage
        );
      }
      
      throw error;
    }
  }

  /**
   * Verifica se precisa atualizar o arquivo baseado na última modificação dos dados
   */
  private precisaAtualizarDados(): boolean {
    const db = this.databaseService.getDb();
    
    try {
      // Pega timestamp da última atualização em qualquer tabela relevante
      const ultimoContrato = db
        .prepare('SELECT MAX(updated_at) as ultima_atualizacao FROM contratos')
        .get() as any;
      
      const ultimoBoleto = db
        .prepare('SELECT MAX(updated_at) as ultima_atualizacao FROM boletos')
        .get() as any;
      
      const ultimoTerreno = db
        .prepare('SELECT MAX(updated_at) as ultima_atualizacao FROM terrenos')
        .get() as any;

      const ultimoCliente = db
        .prepare('SELECT MAX(updated_at) as ultima_atualizacao FROM cadastro_contratual')
        .get() as any;

      const datas = [
        ultimoContrato?.ultima_atualizacao,
        ultimoBoleto?.ultima_atualizacao,
        ultimoTerreno?.ultima_atualizacao,
        ultimoCliente?.ultima_atualizacao,
      ].filter(d => d);

      if (datas.length === 0) {
        return false; // Nenhum dado
      }

      // Pega a data mais recente de mudança nos dados
      const ultimaMudanca = new Date(
        Math.max(...datas.map(d => new Date(d).getTime()))
      ).getTime();

      // Pega a última exportação registrada
      const ultimaExportacaoTime = this.ultimaAtualizacao.get('relatorio_completo') || 0;

      // Se os dados foram modificados após a última exportação, precisa atualizar
      return ultimaMudanca > ultimaExportacaoTime;
    } catch (error) {
      this.logger.error(
        `Erro ao verificar se precisa atualizar dados: ${error instanceof Error ? error.message : String(error)}`,
        'ExportacaoService',
      );
      return true; // Em caso de erro, tenta atualizar por segurança
    }
  }

  /**
   * Obtém o nome do arquivo para exportação automática
   */
  private getNomeArquivo(tipo: string): string {
    const hoje = new Date();
    const dia = String(hoje.getDate()).padStart(2, '0');
    const mes = String(hoje.getMonth() + 1).padStart(2, '0');
    const ano = hoje.getFullYear();
    const data = `${dia}-${mes}-${ano}`; // Formato brasileiro: DD-MM-YYYY
    // Apenas relatorio_completo é usado na exportação automática
    if (tipo === 'relatorio_completo') {
      return `relatorio_completo.xlsx`;
    }
    return `${tipo}_${data}.xlsx`;
  }

  /**
   * Exporta todos os arquivos automaticamente
   * ATUALIZADO: Agora salva apenas um único arquivo Excel com todas as abas
   */
  async exportarTodosAutomaticamente(): Promise<void> {
    const pasta = this.configService.getExportacaoPasta();
    if (!pasta) {
      return; // Pasta não configurada
    }

    try {
      // Exportar apenas o relatório completo (único arquivo com todas as abas)
      await this.exportarRelatorioCompletoAutomatico();

      this.logger.log('Exportação automática concluída (arquivo único)', 'ExportacaoService');
    } catch (error) {
      this.logger.error(
        `Erro na exportação automática: ${error instanceof Error ? error.message : String(error)}`,
        'ExportacaoService',
      );
    }
  }

  /**
   * Exporta relatório completo automaticamente
   */
  async exportarRelatorioCompletoAutomatico(): Promise<void> {
    if (!this.precisaAtualizarDados()) {
      return;
    }

    const buffer = await this.exportarRelatorioCompleto();
    await this.salvarArquivoExcel(this.getNomeArquivo('relatorio_completo'), buffer);
    this.ultimaAtualizacao.set('relatorio_completo', Date.now());
  }

  /**
   * Força atualização de todos os arquivos
   */
  async forcarAtualizacao(): Promise<void> {
    this.ultimaAtualizacao.clear();
    await this.exportarTodosAutomaticamente();
  }

  /**
   * Invalida o cache de exportação - chamado quando dados mudam
   */
  invalidarCache(): void {
    this.ultimaAtualizacao.clear();
    this.logger.log('Cache de exportação invalidado', 'ExportacaoService');
  }

  /**
   * Schedule task: atualiza exportação a cada 5 minutos se houver mudanças
   */
  @Cron(CronExpression.EVERY_5_MINUTES)
  async atualizarExportacaoSchedulado(): Promise<void> {
    const pasta = this.configService.getExportacaoPasta();
    if (!pasta) {
      return; // Pasta não configurada
    }

    try {
      // Verifica se houve mudanças nos dados desde a última exportação
      if (this.precisaAtualizarDados()) {
        await this.exportarTodosAutomaticamente();
      }
    } catch (error) {
      this.logger.error(
        `Erro na atualização agendada de exportação: ${error instanceof Error ? error.message : String(error)}`,
        'ExportacaoService',
      );
    }
  }
}
