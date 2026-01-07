import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { BoletosService } from '../boletos/boletos.service';
import * as XLSX from 'xlsx';

@Injectable()
export class ExportacaoService {
  constructor(
    private readonly databaseService: DatabaseService,
    private readonly boletosService: BoletosService,
  ) {}

  async exportarClientes(): Promise<Buffer> {
    const db = this.databaseService.getDb();
    const clientes = db
      .prepare('SELECT * FROM cadastro_contratual ORDER BY nome_completo ASC')
      .all() as any[];

    const dados = clientes.map((cliente) => ({
      'ID': cliente.id,
      'Nome Completo': cliente.nome_completo,
      'CPF/CNPJ': cliente.cpf_cnpj,
      'Email': cliente.email || '',
      'Telefone': cliente.telefone || '',
      'Endereço': cliente.endereco_completo || '',
      'Bairro': cliente.bairro || '',
      'Cidade': cliente.cidade || '',
      'UF': cliente.uf || '',
      'CEP': cliente.cep || '',
      'Estado Civil': cliente.estado_civil || '',
      'Profissão': cliente.profissao || '',
      'Data de Nascimento': cliente.data_de_nascimento || '',
      'Criado em': cliente.created_at || '',
      'Atualizado em': cliente.updated_at || '',
    }));

    const workbook = XLSX.utils.book_new();
    const worksheet = XLSX.utils.json_to_sheet(dados);
    
    // Ajustar largura das colunas
    worksheet['!cols'] = [
      { wch: 5 },  // ID
      { wch: 30 }, // Nome Completo
      { wch: 18 }, // CPF/CNPJ
      { wch: 30 }, // Email
      { wch: 15 }, // Telefone
      { wch: 40 }, // Endereço
      { wch: 20 }, // Bairro
      { wch: 20 }, // Cidade
      { wch: 3 },  // UF
      { wch: 10 }, // CEP
      { wch: 15 }, // Estado Civil
      { wch: 20 }, // Profissão
      { wch: 15 }, // Data de Nascimento
      { wch: 20 }, // Criado em
      { wch: 20 }, // Atualizado em
    ];

    XLSX.utils.book_append_sheet(workbook, worksheet, 'Clientes');
    return XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
  }

  async exportarTerrenos(): Promise<Buffer> {
    const db = this.databaseService.getDb();
    const terrenos = db
      .prepare('SELECT * FROM terrenos ORDER BY codigo ASC')
      .all() as any[];

    const dados = terrenos.map((terreno) => ({
      'ID': terreno.id,
      'Código': terreno.codigo,
      'Descrição': terreno.descricao || '',
      'Metros (m²)': terreno.metros,
      'Valor Bruto': terreno.valor_bruto,
      'Valor Nominal': terreno.valor_nominal,
      'Valor Entrada': terreno.valor_entrada || 0,
      'Quantidade de Parcelas': terreno.quantidade_parcelas || 0,
      'Correção (%)': terreno.correcao || 0,
      'Condições de Pagamento': terreno.condicoes_pagamento || '',
      'Status': terreno.status,
      'Criado em': terreno.created_at || '',
      'Atualizado em': terreno.updated_at || '',
    }));

    const workbook = XLSX.utils.book_new();
    const worksheet = XLSX.utils.json_to_sheet(dados);
    
    worksheet['!cols'] = [
      { wch: 5 },  // ID
      { wch: 15 }, // Código
      { wch: 40 }, // Descrição
      { wch: 12 }, // Metros
      { wch: 15 }, // Valor Bruto
      { wch: 15 }, // Valor Nominal
      { wch: 15 }, // Valor Entrada
      { wch: 20 }, // Quantidade de Parcelas
      { wch: 12 }, // Correção
      { wch: 30 }, // Condições
      { wch: 12 }, // Status
      { wch: 20 }, // Criado em
      { wch: 20 }, // Atualizado em
    ];

    XLSX.utils.book_append_sheet(workbook, worksheet, 'Terrenos');
    return XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
  }

  async exportarContratos(): Promise<Buffer> {
    const db = this.databaseService.getDb();
    const contratos = db
      .prepare(`
        SELECT 
          c.*,
          cc.nome_completo as cliente_nome,
          cc.cpf_cnpj
        FROM contratos c
        INNER JOIN cadastro_contratual cc ON c.cliente_id = cc.id
        ORDER BY c.numero_contrato ASC
      `)
      .all() as any[];

    const dados = contratos.map((contrato) => ({
      'ID': contrato.id,
      'Número do Contrato': contrato.numero_contrato,
      'Cliente': contrato.cliente_nome || '',
      'CPF/CNPJ': contrato.cpf_cnpj || '',
      'Data Minuta': contrato.data_minuta || '',
      'Valor Total': contrato.valor_total,
      'Valor Entrada': contrato.valor_entrada || 0,
      'Saldo Financiado': contrato.saldo_financiado,
      'Saldo Devedor': contrato.saldo_devedor,
      'Valor da Parcela': contrato.valor_parcela,
      'Quantidade de Parcelas': contrato.quantidade_parcelas,
      'Prazo Nominal': contrato.prazo_nominal,
      'Prazo': contrato.prazo,
      'Taxa (%)': contrato.taxa || 0,
      'Corretor': contrato.corretor || '',
      'Vencimento': contrato.vencimento || '',
      'Primeira Parcela': contrato.primeira_parcela || contrato.valor_parcela,
      'Status': contrato.status,
      'Criado em': contrato.created_at || '',
      'Atualizado em': contrato.updated_at || '',
    }));

    const workbook = XLSX.utils.book_new();
    const worksheet = XLSX.utils.json_to_sheet(dados);
    
    worksheet['!cols'] = [
      { wch: 5 },  // ID
      { wch: 20 }, // Número
      { wch: 30 }, // Cliente
      { wch: 18 }, // CPF/CNPJ
      { wch: 12 }, // Data Minuta
      { wch: 15 }, // Valor Total
      { wch: 15 }, // Valor Entrada
      { wch: 15 }, // Saldo Financiado
      { wch: 15 }, // Saldo Devedor
      { wch: 15 }, // Valor Parcela
      { wch: 20 }, // Qtd Parcelas
      { wch: 12 }, // Prazo Nominal
      { wch: 8 },  // Prazo
      { wch: 10 }, // Taxa
      { wch: 20 }, // Corretor
      { wch: 12 }, // Vencimento
      { wch: 15 }, // Primeira Parcela
      { wch: 12 }, // Status
      { wch: 20 }, // Criado em
      { wch: 20 }, // Atualizado em
    ];

    XLSX.utils.book_append_sheet(workbook, worksheet, 'Contratos');
    return XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
  }

  async exportarBoletos(filtros?: any): Promise<Buffer> {
    const boletos = await this.boletosService.findAll(filtros);

    const dados = boletos.map((boleto) => ({
      'ID': boleto.id,
      'Número do Boleto': boleto.numero_boleto,
      'Nosso Número': boleto.nosso_numero || '',
      'Parcela': boleto.parcela,
      'Valor da Parcela': boleto.valor_parcela,
      'Data de Vencimento': boleto.data_vencimento,
      'Data de Pagamento': boleto.data_pagamento || '',
      'Status': boleto.status,
      'Código de Barras': boleto.codigo_barras || '',
      'Linha Digitável': boleto.linha_digitavel || '',
      'Observações': boleto.observacoes || '',
      'Criado em': boleto.created_at,
      'Atualizado em': boleto.updated_at,
    }));

    const workbook = XLSX.utils.book_new();
    const worksheet = XLSX.utils.json_to_sheet(dados);
    
    worksheet['!cols'] = [
      { wch: 5 },  // ID
      { wch: 20 }, // Número do Boleto
      { wch: 18 }, // Nosso Número
      { wch: 8 },  // Parcela
      { wch: 15 }, // Valor
      { wch: 15 }, // Vencimento
      { wch: 15 }, // Pagamento
      { wch: 12 }, // Status
      { wch: 50 }, // Código de Barras
      { wch: 50 }, // Linha Digitável
      { wch: 30 }, // Observações
      { wch: 20 }, // Criado em
      { wch: 20 }, // Atualizado em
    ];

    XLSX.utils.book_append_sheet(workbook, worksheet, 'Boletos');
    return XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
  }

  async exportarRelatorioCompleto(): Promise<Buffer> {
    const db = this.databaseService.getDb();
    const workbook = XLSX.utils.book_new();

    // Clientes
    const clientes = db
      .prepare('SELECT * FROM cadastro_contratual ORDER BY nome_completo ASC')
      .all() as any[];
    const clientesData = clientes.map((c) => ({
      'ID': c.id,
      'Nome Completo': c.nome_completo,
      'CPF/CNPJ': c.cpf_cnpj,
      'Email': c.email || '',
      'Telefone': c.telefone || '',
      'Cidade': c.cidade || '',
      'UF': c.uf || '',
    }));
    const clientesSheet = XLSX.utils.json_to_sheet(clientesData);
    XLSX.utils.book_append_sheet(workbook, clientesSheet, 'Clientes');

    // Terrenos
    const terrenos = db
      .prepare('SELECT * FROM terrenos ORDER BY codigo ASC')
      .all() as any[];
    const terrenosData = terrenos.map((t) => ({
      'ID': t.id,
      'Código': t.codigo,
      'Metros (m²)': t.metros,
      'Valor Bruto': t.valor_bruto,
      'Valor Nominal': t.valor_nominal,
      'Status': t.status,
    }));
    const terrenosSheet = XLSX.utils.json_to_sheet(terrenosData);
    XLSX.utils.book_append_sheet(workbook, terrenosSheet, 'Terrenos');

    // Contratos
    const contratos = db
      .prepare(`
        SELECT 
          c.*,
          cc.nome_completo as cliente_nome
        FROM contratos c
        INNER JOIN cadastro_contratual cc ON c.cliente_id = cc.id
        ORDER BY c.numero_contrato ASC
      `)
      .all() as any[];
    const contratosData = contratos.map((c) => ({
      'ID': c.id,
      'Número': c.numero_contrato,
      'Cliente': c.cliente_nome || '',
      'Valor Total': c.valor_total,
      'Saldo Devedor': c.saldo_devedor,
      'Parcelas': c.quantidade_parcelas,
      'Status': c.status,
    }));
    const contratosSheet = XLSX.utils.json_to_sheet(contratosData);
    XLSX.utils.book_append_sheet(workbook, contratosSheet, 'Contratos');

    // Boletos
    const boletos = await this.boletosService.findAll();
    const boletosData = boletos.map((b) => ({
      'ID': b.id,
      'Número': b.numero_boleto,
      'Parcela': b.parcela,
      'Valor': b.valor_parcela,
      'Vencimento': b.data_vencimento,
      'Pagamento': b.data_pagamento || '',
      'Status': b.status,
    }));
    const boletosSheet = XLSX.utils.json_to_sheet(boletosData);
    XLSX.utils.book_append_sheet(workbook, boletosSheet, 'Boletos');

    return XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
  }
}
