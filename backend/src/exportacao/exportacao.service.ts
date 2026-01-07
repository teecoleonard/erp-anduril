import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { BoletosService } from '../boletos/boletos.service';
import { FilterBoletoDto } from '../boletos/dto/filter-boleto.dto';
import * as XLSX from 'xlsx';

@Injectable()
export class ExportacaoService {
  constructor(
    private readonly databaseService: DatabaseService,
    private readonly boletosService: BoletosService,
  ) {}

  /**
   * Exporta todos os clientes (cadastro contratual) para Excel
   */
  async exportarClientes(): Promise<Buffer> {
    const db = this.databaseService.getDb();
    const clientes = db
      .prepare('SELECT * FROM cadastro_contratual ORDER BY nome_completo ASC')
      .all() as any[];

    // Preparar dados para Excel
    const dados = clientes.map((cliente) => ({
      'ID': cliente.id,
      'Nome Completo': cliente.nome_completo,
      'CPF/CNPJ': cliente.cpf_cnpj,
      'Nacionalidade': cliente.nacionalidade || '',
      'Estado Civil': cliente.estado_civil || '',
      'Profissão': cliente.profissao || '',
      'Data de Nascimento': cliente.data_de_nascimento || '',
      'Naturalidade': cliente.naturalidade || '',
      'RG': cliente.rg || '',
      'Órgão Emissor': cliente.orgao_emissor || '',
      'Endereço': cliente.endereco_completo || '',
      'Bairro': cliente.bairro || '',
      'Cidade': cliente.cidade || '',
      'UF': cliente.uf || '',
      'CEP': cliente.cep || '',
      'Email': cliente.email || '',
      'Telefone': cliente.telefone || '',
      'Criado em': cliente.created_at || '',
      'Atualizado em': cliente.updated_at || '',
    }));

    // Criar workbook e worksheet
    const workbook = XLSX.utils.book_new();
    const worksheet = XLSX.utils.json_to_sheet(dados);

    // Ajustar largura das colunas
    const colWidths = [
      { wch: 5 },  // ID
      { wch: 30 }, // Nome Completo
      { wch: 18 }, // CPF/CNPJ
      { wch: 12 }, // Nacionalidade
      { wch: 15 }, // Estado Civil
      { wch: 20 }, // Profissão
      { wch: 15 }, // Data de Nascimento
      { wch: 15 }, // Naturalidade
      { wch: 12 }, // RG
      { wch: 12 }, // Órgão Emissor
      { wch: 40 }, // Endereço
      { wch: 20 }, // Bairro
      { wch: 20 }, // Cidade
      { wch: 5 },  // UF
      { wch: 10 }, // CEP
      { wch: 30 }, // Email
      { wch: 15 }, // Telefone
      { wch: 20 }, // Criado em
      { wch: 20 }, // Atualizado em
    ];
    worksheet['!cols'] = colWidths;

    // Adicionar worksheet ao workbook
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Clientes');

    // Converter para buffer
    return XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
  }

  /**
   * Exporta boletos com filtros opcionais
   */
  async exportarBoletos(filtros?: FilterBoletoDto): Promise<Buffer> {
    const boletos = await this.boletosService.findAll(filtros);

    // Preparar dados para Excel
    const dados = boletos.map((boleto) => ({
      'ID': boleto.id,
      'Número do Boleto': boleto.numero_boleto,
      'Nosso Número': boleto.nosso_numero || '',
      'Contrato ID': boleto.contrato_id,
      'Cliente ID': boleto.cliente_id,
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

    // Criar workbook e worksheet
    const workbook = XLSX.utils.book_new();
    const worksheet = XLSX.utils.json_to_sheet(dados);

    // Ajustar largura das colunas
    const colWidths = [
      { wch: 5 },  // ID
      { wch: 20 }, // Número do Boleto
      { wch: 15 }, // Nosso Número
      { wch: 10 }, // Contrato ID
      { wch: 10 }, // Cliente ID
      { wch: 8 },  // Parcela
      { wch: 15 }, // Valor da Parcela
      { wch: 15 }, // Data de Vencimento
      { wch: 15 }, // Data de Pagamento
      { wch: 12 }, // Status
      { wch: 50 }, // Código de Barras
      { wch: 50 }, // Linha Digitável
      { wch: 30 }, // Observações
      { wch: 20 }, // Criado em
      { wch: 20 }, // Atualizado em
    ];
    worksheet['!cols'] = colWidths;

    // Adicionar worksheet ao workbook
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Boletos');

    // Converter para buffer
    return XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
  }

  /**
   * Exporta relatório completo com múltiplas abas
   */
  async exportarRelatorioCompleto(): Promise<Buffer> {
    const db = this.databaseService.getDb();
    const workbook = XLSX.utils.book_new();

    // Aba 1: Clientes
    const clientes = db
      .prepare('SELECT * FROM cadastro_contratual ORDER BY nome_completo ASC')
      .all() as any[];
    
    const dadosClientes = clientes.map((cliente) => ({
      'ID': cliente.id,
      'Nome Completo': cliente.nome_completo,
      'CPF/CNPJ': cliente.cpf_cnpj,
      'Email': cliente.email || '',
      'Telefone': cliente.telefone || '',
      'Cidade': cliente.cidade || '',
      'UF': cliente.uf || '',
      'Criado em': cliente.created_at || '',
    }));

    const wsClientes = XLSX.utils.json_to_sheet(dadosClientes);
    wsClientes['!cols'] = [
      { wch: 5 }, { wch: 30 }, { wch: 18 }, { wch: 30 },
      { wch: 15 }, { wch: 20 }, { wch: 5 }, { wch: 20 },
    ];
    XLSX.utils.book_append_sheet(workbook, wsClientes, 'Clientes');

    // Aba 2: Contratos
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
      .all() as any[];

    const dadosContratos = contratos.map((contrato) => ({
      'ID': contrato.id,
      'Número do Contrato': contrato.numero_contrato,
      'Cliente': contrato.cliente_nome,
      'CPF/CNPJ': contrato.cpf_cnpj,
      'Data Minuta': contrato.data_minuta,
      'Valor Total': contrato.valor_total,
      'Valor Entrada': contrato.valor_entrada || 0,
      'Saldo Financiado': contrato.saldo_financiado,
      'Saldo Devedor': contrato.saldo_devedor,
      'Valor da Parcela': contrato.valor_parcela,
      'Quantidade de Parcelas': contrato.quantidade_parcelas,
      'Prazo': contrato.prazo,
      'Prazo Nominal': contrato.prazo_nominal,
      'Status': contrato.status,
      'Criado em': contrato.created_at,
    }));

    const wsContratos = XLSX.utils.json_to_sheet(dadosContratos);
    wsContratos['!cols'] = [
      { wch: 5 }, { wch: 20 }, { wch: 30 }, { wch: 18 },
      { wch: 12 }, { wch: 15 }, { wch: 15 }, { wch: 15 },
      { wch: 15 }, { wch: 15 }, { wch: 8 }, { wch: 8 },
      { wch: 8 }, { wch: 12 }, { wch: 20 },
    ];
    XLSX.utils.book_append_sheet(workbook, wsContratos, 'Contratos');

    // Aba 3: Terrenos
    const terrenos = db
      .prepare('SELECT * FROM terrenos ORDER BY codigo ASC')
      .all() as any[];

    const dadosTerrenos = terrenos.map((terreno) => ({
      'ID': terreno.id,
      'Código': terreno.codigo,
      'Descrição': terreno.descricao || '',
      'Metros': terreno.metros,
      'Valor Bruto': terreno.valor_bruto,
      'Valor Nominal': terreno.valor_nominal,
      'Valor Entrada': terreno.valor_entrada || 0,
      'Quantidade de Parcelas': terreno.quantidade_parcelas || '',
      'Status': terreno.status,
      'Criado em': terreno.created_at,
    }));

    const wsTerrenos = XLSX.utils.json_to_sheet(dadosTerrenos);
    wsTerrenos['!cols'] = [
      { wch: 5 }, { wch: 15 }, { wch: 30 }, { wch: 10 },
      { wch: 15 }, { wch: 15 }, { wch: 15 }, { wch: 8 },
      { wch: 12 }, { wch: 20 },
    ];
    XLSX.utils.book_append_sheet(workbook, wsTerrenos, 'Terrenos');

    // Aba 4: Boletos
    const boletos = await this.boletosService.findAll();

    const dadosBoletos = boletos.map((boleto) => ({
      'ID': boleto.id,
      'Número do Boleto': boleto.numero_boleto,
      'Nosso Número': boleto.nosso_numero || '',
      'Contrato ID': boleto.contrato_id,
      'Parcela': boleto.parcela,
      'Valor da Parcela': boleto.valor_parcela,
      'Data de Vencimento': boleto.data_vencimento,
      'Data de Pagamento': boleto.data_pagamento || '',
      'Status': boleto.status,
      'Criado em': boleto.created_at,
    }));

    const wsBoletos = XLSX.utils.json_to_sheet(dadosBoletos);
    wsBoletos['!cols'] = [
      { wch: 5 }, { wch: 20 }, { wch: 15 }, { wch: 10 },
      { wch: 8 }, { wch: 15 }, { wch: 15 }, { wch: 15 },
      { wch: 12 }, { wch: 20 },
    ];
    XLSX.utils.book_append_sheet(workbook, wsBoletos, 'Boletos');

    // Converter para buffer
    return XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
  }
}
