/**
 * Tipos compartilhados entre páginas
 * 
 * Evita uso de 'any' e melhora type safety em toda a aplicação
 */

// ============================================
// CONTRATO
// ============================================
export interface Contrato {
  id: number;
  cliente_id: number;
  terreno_id: number;
  numero_contrato: string;
  cliente_nome?: string; // Adicionado para exibição em previews
  data_assinatura: string; // YYYY-MM-DD
  saldo_financiado: number;
  valor_parcela: number;
  corretor?: string;
  taxa?: number;
  valor_entrada?: number;
  mes_inicio_pagamento?: number;
  ano_inicio_pagamento?: number;
  data_vencimento?: string; // YYYY-MM-DD
  primeira_parcela?: number;
  saldo_devedor: number;
  valor_total: number;
  quantidade_parcelas: number;
  dia_do_vencimento?: number; // Dia do mês para vencimento de boletos
  indice_de_reajuste?: number;
  data_do_ultimo_reajuste?: string; // YYYY-MM-DD
  contrato_especial?: boolean;
  status: ContratoStatus;
  created_at: string;
  updated_at: string;
  // Propriedades temporárias para preview/export
  quantidade_boletos_preview?: number;
  valor_total_preview?: number;
}

export type ContratoStatus = 'ativo' | 'inativo' | 'cancelado' | 'finalizado' | 'inadimplente';

// ============================================
// BOLETO
// ============================================
export interface Boleto {
  id: number;
  contrato_id: number;
  cliente_id: number;
  cadastro_simplificado_id?: number;
  numero_boleto: string;
  nosso_numero?: string;
  parcela: number;
  valor_parcela: number;
  data_vencimento: string; // YYYY-MM-DD
  data_pagamento?: string; // YYYY-MM-DD
  valor_pago?: number;
  status: BoletoStatus;
  codigo_barras?: string;
  linha_digitavel?: string;
  observacoes?: string;
  created_at: string;
  updated_at: string;
}

export type BoletoStatus = 'aberto' | 'confirmado' | 'liquidado' | 'apos_baixa' | 'baixado' | 'em_carteira' | 'cancelado' | 'vencido' | 'rejeitado';

// ============================================
// CLIENTE
// ============================================
export interface Cliente {
  id: number;
  nome_completo: string;
  cpf_cnpj: string;
  email?: string;
  telefone?: string;
  endereco_completo?: string;
  cidade?: string;
  uf?: string;
  cep?: string;
  estado_civil?: string;
  created_at: string;
  updated_at: string;
}

// ============================================
// TERRENO
// ============================================
export interface Terreno {
  id: number;
  matricula?: string;
  descricao?: string;
  lote?: string;
  quadra?: string;
  area?: number;
  logradouro?: string;
  preco: number;
  custo?: number;
  condicoes_pagamento?: string;
  status: TerrenoStatus;
  created_at: string;
  updated_at: string;
}

export type TerrenoStatus = 'disponivel' | 'reservado' | 'vendido';

// ============================================
// EMPRESA
// ============================================
export interface Empresa {
  id?: number;
  tipo_inscricao: '1' | '2'; // '1' = CPF, '2' = CNPJ
  numero_inscricao: string;
  codigo_transmissao?: string;
  nome_empresa: string;
  agencia?: string;
  digito_agencia?: string;
  conta_corrente?: string;
  digito_conta?: string;
  carteira?: string;
  codigo_cooperativa?: string; // Código da cooperativa (4 dígitos) para Sicoob
  codigo_cliente?: string; // Código do cliente/beneficiário (10 dígitos) para Sicoob
  modalidade?: string; // Modalidade (2 dígitos) para Sicoob
  created_at?: string;
  updated_at?: string;
}

// ============================================
// REMESSA CNAB
// ============================================
export interface RemessaCNAB {
  id: number;
  numero_remessa: string;
  data_geracao: string; // YYYY-MM-DD
  quantidade_boletos: number;
  valor_total: number;
  arquivo_gerado: string;
  status: RemessaStatus;
  observacoes?: string;
  created_at: string;
  updated_at: string;
}

export type RemessaStatus = 'pendente' | 'enviado' | 'processado' | 'erro';

// ============================================
// RETORNO CNAB
// ============================================
export interface RetornoCNAB {
  id: number;
  numero_retorno: string;
  data_retorno: string; // YYYY-MM-DD
  quantidade_boletos: number;
  quantidade_confirmados: number;
  quantidade_aceitos: number;
  quantidade_apos_baixa: number;
  quantidade_baixados: number;
  quantidade_em_carteira: number;
  quantidade_rejeitados: number;
  arquivo_processado: string;
  status: RetornoStatus;
  observacoes?: string;
  created_at: string;
  updated_at: string;
}

export type RetornoStatus = 'pendente' | 'processado' | 'erro';

// ============================================
// DTOs - FILTROS E OPERAÇÕES
// ============================================
export interface FilterContratoDto {
  cliente_id?: number;
  status?: ContratoStatus;
  numero_contrato?: string;
}

export interface FilterBoletoDto {
  status?: BoletoStatus;
  contrato_id?: number;
  cliente_id?: number;
  data_vencimento_inicio?: string;
  data_vencimento_fim?: string;
  data_pagamento_inicio?: string;
  data_pagamento_fim?: string;
}

export interface GerarRemessaDto {
  boleto_ids: number[];
  banco_codigo?: number;
  data_inicial?: string;
  data_final?: string;
  serie_titulos?: string;
  nome_arquivo?: string;
  extensao_arquivo?: 'txt' | 'REM';
}

export interface UpdateBoletoDto {
  status?: BoletoStatus;
  data_pagamento?: string;
  observacoes?: string;
  valor_pago?: number;
}

export interface UpdateEmpresaDto {
  tipo_inscricao?: '1' | '2';
  numero_inscricao?: string;
  codigo_transmissao?: string;
  nome_empresa?: string;
  agencia?: string;
  digito_agencia?: string;
  conta_corrente?: string;
  digito_conta?: string;
  carteira?: string;
  codigo_cooperativa?: string; // Código da cooperativa (4 dígitos) para Sicoob
  codigo_cliente?: string; // Código do cliente/beneficiário (10 dígitos) para Sicoob
  modalidade?: string; // Modalidade (2 dígitos) para Sicoob
}
