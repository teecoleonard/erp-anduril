import {
  IsInt,
  IsNumber,
  IsOptional,
  IsDateString,
  IsEnum,
  IsString,
  Min,
} from 'class-validator';

// Validar se o status do contrato é ativo, cancelado ou finalizado depois.
export enum StatusContrato {
  ATIVO = 'ativo',
  CANCELADO = 'cancelado',
  FINALIZADO = 'finalizado',
}

export class CreateContratoDto {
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

  @IsDateString({}, { message: 'Data do contrato deve ser uma data válida' })
  data_assinatura!: string;

  @IsOptional()
  @IsNumber({}, { message: 'Correção deve ser um número' })
  @Min(0, { message: 'Correção deve ser maior ou igual a zero' })
  correcao?: number;

  @IsOptional()
  @IsString()
  condicoes_pagamento?: string;

  @IsOptional()
  @IsEnum(StatusContrato, {
    message: 'Status deve ser: ativo, cancelado ou finalizado',
  })
  status?: StatusContrato;
}

