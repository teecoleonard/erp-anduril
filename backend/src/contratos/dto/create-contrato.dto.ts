import {
  IsInt,
  IsNumber,
  IsOptional,
  IsDateString,
  IsEnum,
  IsString,
  IsBoolean,
  ValidateIf,
  Min,
  Max,
} from 'class-validator';

// Validar se o status do contrato é ativo, inativo, cancelado, finalizado, inadimplente, a_vencer ou vencido.
export enum StatusContrato {
  ATIVO = 'ativo',
  INATIVO = 'inativo',
  CANCELADO = 'cancelado',
  FINALIZADO = 'finalizado',
  INADIMPLENTE = 'inadimplente',
  A_VENCER = 'a_vencer',
  VENCIDO = 'vencido',
}

export class CreateContratoDto {
  @IsString({ message: 'Número do contrato é obrigatório' })
  numero_contrato!: string;

  @IsInt({ message: 'ID do cliente deve ser um número inteiro' })
  cliente_id!: number;

  @IsInt({ message: 'ID do terreno deve ser um número inteiro' })
  terreno_id!: number;

  @IsNumber({}, { message: 'Valor total é obrigatório e deve ser um número' })
  @Min(0, { message: 'Valor total deve ser maior ou igual a zero' })
  valor_total!: number;

  @IsOptional()
  @IsNumber({}, { message: 'Valor entrada deve ser um número' })
  @Min(0, { message: 'Valor entrada deve ser maior ou igual a zero' })
  valor_entrada?: number;

  @IsInt({ message: 'Número de parcelas é obrigatório e deve ser um número inteiro' })
  @ValidateIf((o) => !o.pago_a_vista) // Só valida se NÃO é pago à vista
  @Min(1, { message: 'Número de parcelas deve ser maior que zero' })
  quantidade_parcelas!: number;

  @IsOptional()
  @IsNumber({}, { message: 'Taxa deve ser um número' })
  @Min(0, { message: 'Taxa deve ser maior ou igual a zero' })
  taxa?: number; // Juros, correção, percentual (substitui correcao)

  @IsOptional()
  @IsString()
  corretor?: string; // Nome do corretor

  @IsDateString({}, { message: 'Data de assinatura deve ser uma data válida' })
  data_assinatura!: string; // Data de assinatura

  @IsOptional()
  @IsInt({ message: 'Mês de início de pagamento deve ser um número inteiro' })
  @Min(1, { message: 'Mês de início de pagamento deve estar entre 1 e 12' })
  @Max(12, { message: 'Mês de início de pagamento deve estar entre 1 e 12' })
  mes_inicio_pagamento?: number; // Mês de início de pagamento (carência)

  @IsOptional()
  @IsInt({ message: 'Ano de início de pagamento deve ser um número inteiro' })
  @Min(1900, { message: 'Ano de início de pagamento deve ser válido' })
  ano_inicio_pagamento?: number; // Ano de início de pagamento (carência)

  // ✨ NOVO: Flag para indicar se é um contrato antigo (importação)
  @IsOptional()
  @IsBoolean({ message: 'é_contrato_antigo deve ser true ou false' })
  é_contrato_antigo?: boolean;

  // ✨ NOVO: Data de vencimento manual (obrigatória apenas se é_contrato_antigo = true)
  @ValidateIf((o) => o.é_contrato_antigo === true)
  @IsDateString({}, { message: 'data_vencimento deve estar no formato YYYY-MM-DD' })
  @IsOptional()
  data_vencimento?: string; // Data de vencimento (manual para antigos, calculada para novos)

  @IsOptional()
  @IsNumber({}, { message: 'Índice de reajuste deve ser um número' })
  @Min(0, { message: 'Índice de reajuste deve ser maior ou igual a zero' })
  indice_de_reajuste?: number; // Índice de reajuste do contrato

  @IsOptional()
  @IsDateString({}, { message: 'Data do último reajuste deve ser uma data válida' })
  data_do_ultimo_reajuste?: string; // Data do último reajuste

  @IsOptional()
  @IsNumber({}, { message: 'Primeira parcela deve ser um número' })
  @Min(0, { message: 'Primeira parcela deve ser maior ou igual a zero' })
  primeira_parcela?: number; // Valor da primeira parcela

  @IsOptional()
  contrato_especial?: boolean; // Flag para contrato especial (sem reajuste)

  @IsNumber({}, { message: 'Dia do vencimento é obrigatório' })
  dia_do_vencimento!: number; // Dia do mês escolhido para vencimento dos boletos

  @IsOptional()
  @IsBoolean({ message: 'pago_a_vista deve ser true ou false' })
  pago_a_vista?: boolean; // Flag para contrato pago à vista (sem parcelamento, nasce finalizado)

  @IsOptional()
  @IsEnum(StatusContrato, {
    message: 'Status deve ser: ativo, inativo, cancelado ou finalizado ',
  })
  status?: StatusContrato;
}

