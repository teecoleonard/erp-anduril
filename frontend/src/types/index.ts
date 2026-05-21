// Tipos baseados nas interfaces do backend

export interface CadastroContratual {
  id: number;
  nome_completo: string;
  nacionalidade?: string;
  estado_civil?: string;
  profissao?: string;
  data_de_nascimento?: string;
  naturalidade?: string;
  nome_do_pai?: string;
  nome_da_mae?: string;
  rg?: string;
  orgao_emissor?: string;
  cpf_cnpj: string;
  endereco_completo?: string;
  bairro?: string;
  cidade?: string;
  uf?: string;
  cep?: string;
  email?: string;
  telefone?: string;
  nome_do_conjuge?: string;
  data_do_casamento?: string;
  regime_de_bens?: string;
  livro_do_casamento?: string;
  folhas?: string;
  termo_matricula?: string;
  cartorio_do_casamento?: string;
  regime_diferente_de_comunhao_parcial?: boolean;
  escritura_de_pacto_antenupcial?: boolean;
  dados_de_registro_do_pacto?: string;
  uniao_estavel?: boolean;
  dados_da_escritura_publica_de_uniao_estavel?: string;
  cpf_do_conjuge_companheiro?: string;
  rg_do_conjuge_companheiro?: string;
  orgao_emissor_do_conjuge_companheiro?: string;
  profissao_do_conjuge_companheiro?: string;
  data_de_nascimento_do_conjuge_companheiro?: string;
  naturalidade_do_conjuge_companheiro?: string;
  email_do_conjuge_companheiro?: string;
  telefone_do_conjuge_companheiro?: string;
  created_at: string;
  updated_at: string;
}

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
  status: 'disponivel' | 'reservado' | 'vendido';
  created_at: string;
  updated_at: string;
}

export interface Contrato {
  id: number;
  cliente_id: number;
  terreno_id: number;
  cliente_nome?: string;
  cpf_cnpj?: string;
  numero_contrato: string;
  data_assinatura: string;
  saldo_financiado: number;
  valor_parcela: number;
  corretor?: string;
  taxa: number;
  valor_entrada?: number;
  mes_inicio_pagamento?: number;
  ano_inicio_pagamento?: number;
  data_vencimento?: string;
  primeira_parcela?: number;
  saldo_devedor: number;
  valor_total: number;
  quantidade_parcelas: number;
  parcelas_liquidadas?: number; // ✨ Número de parcelas liquidadas (status 'liquidado' ou 'baixado')
  dia_do_vencimento?: number; // Dia do mês para vencimento de boletos
  indice_de_reajuste?: number;
  data_do_ultimo_reajuste?: string;
  contrato_especial?: boolean;
  status: 'ativo' | 'inativo' | 'cancelado' | 'finalizado' | 'inadimplente' | 'a_vencer' | 'vencido';
  created_at: string;
  updated_at: string;
  // Propriedades temporárias para preview/export
  quantidade_boletos_preview?: number;
  valor_total_preview?: number;
}

export interface Boleto {
  id: number;
  contrato_id: number;
  cliente_id: number;
  cliente_nome?: string;
  numero_boleto: string;
  nosso_numero?: string;
  parcela: number;
  valor_parcela: number;
  data_vencimento: string;
  data_pagamento?: string;
  valor_pago?: number;
  status: 'aberto' | 'liquidado' | 'baixado' | 'cancelado' | 'vencido' | 'rejeitado';
  codigo_barras?: string;
  linha_digitavel?: string;
  observacoes?: string;
  numero_remessa?: string;
  remessa_id?: number;
  created_at: string;
  updated_at: string;
}

// DTOs para criação e atualização
export interface CreateCadastroContratualDto {
  nome_completo: string;
  nacionalidade?: string;
  estado_civil?: string;
  profissao?: string;
  data_de_nascimento?: string;
  naturalidade?: string;
  nome_do_pai?: string;
  nome_da_mae?: string;
  rg?: string;
  orgao_emissor?: string;
  cpf_cnpj: string;
  endereco_completo?: string;
  bairro?: string;
  cidade?: string;
  uf?: string;
  cep?: string;
  email?: string;
  telefone?: string;
  [key: string]: any; // Para campos opcionais do cônjuge
}

export interface UpdateCadastroContratualDto extends Partial<CreateCadastroContratualDto> {}

export interface CreateTerrenoDto {
  codigo: string;
  descricao?: string;
  lote?: string;
  quadra?: string;
  area?: number;
  logradouro?: string;
  preco: number;
  custo?: number;
  condicoes_pagamento?: string;
  status?: 'disponivel' | 'reservado' | 'vendido';
}

export interface UpdateTerrenoDto extends Partial<CreateTerrenoDto> {}

export interface CreateContratoDto {
  cliente_id: number;
  terreno_id: number;
  valor_total: number;
  valor_entrada?: number;
  quantidade_parcelas: number;
  taxa?: number;
  corretor?: string;
  vencimento?: string;
  primeira_parcela?: number;
  dia_do_vencimento?: number; // Dia do mês para vencimento de boletos
  mes_inicio_pagamento?: number;
  ano_inicio_pagamento?: number;
  
  status?: 'ativo' | 'inativo' | 'cancelado' | 'finalizado';
}

export interface UpdateContratoDto extends Partial<CreateContratoDto> {}

export interface FilterBoletoDto {
  status?: 'aberto' | 'liquidado' | 'baixado' | 'cancelado' | 'vencido' | 'rejeitado';
  contrato_id?: number;
  cliente_id?: number;
  data_vencimento_inicio?: string;
  data_vencimento_fim?: string;
  data_pagamento_inicio?: string;
  data_pagamento_fim?: string;
}

// Re-export form data types from schemas
export type { CadastroContratualFormData } from '../schemas/cadastro-contratual.schema';
export type { TerrenoFormData } from '../schemas/terreno.schema';
export type { ContratoFormData } from '../schemas/contrato.schema';

