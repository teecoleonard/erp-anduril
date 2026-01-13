import {
  IsInt,
  IsNumber,
  IsOptional,
  IsDateString,
  IsEnum,
  IsString,
  Min,
} from 'class-validator';

// Validar se o status do contrato é ativo, inativo, cancelado, finalizado ou inadimplente.
export enum StatusContrato {
  ATIVO = 'ativo',
  INATIVO = 'inativo',
  CANCELADO = 'cancelado',
  FINALIZADO = 'finalizado',
  INADIMPLENTE = 'inadimplente',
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
  @Min(1, { message: 'Número de parcelas deve ser maior que zero' })
  quantidade_parcelas!: number;

  @IsOptional()
  @IsInt({ message: 'Prazo deve ser um número inteiro (meses)' })
  @Min(1, { message: 'Prazo deve ser maior que zero' })
  prazo?: number; // Prazo em meses (geralmente igual a quantidade_parcelas)

  @IsOptional()
  @IsNumber({}, { message: 'Taxa deve ser um número' })
  @Min(0, { message: 'Taxa deve ser maior ou igual a zero' })
  taxa?: number; // Juros, correção, percentual (substitui correcao)

  @IsOptional()
  @IsString()
  corretor?: string; // Nome do corretor

  @IsOptional()
  @IsDateString({}, { message: 'Data de vencimento deve ser uma data válida' })
  vencimento?: string; // Data de vencimento

  @IsOptional()
  @IsNumber({}, { message: 'Primeira parcela deve ser um número' })
  @Min(0, { message: 'Primeira parcela deve ser maior ou igual a zero' })
  primeira_parcela?: number; // Valor da primeira parcela

  @IsOptional()
  @IsEnum(StatusContrato, {
    message: 'Status deve ser: ativo, inativo, cancelado ou finalizado',
  })
  status?: StatusContrato;
}

