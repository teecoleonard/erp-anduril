import {
  IsString,
  IsNumber,
  IsOptional,
  IsEnum,
  Min,
  IsInt,
} from 'class-validator';

export enum StatusTerreno {
  DISPONIVEL = 'disponivel',
  RESERVADO = 'reservado',
  VENDIDO = 'vendido',
}

export class CreateTerrenoDto {
  @IsString({ message: 'Código é obrigatório' })
  codigo!: string;

  @IsOptional()
  @IsString()
  descricao?: string;

  @IsOptional()
  @IsString()
  lote?: string;

  @IsOptional()
  @IsString()
  quadra?: string;

  @IsOptional()
  @IsNumber({}, { message: 'Área deve ser um número' })
  @Min(0, { message: 'Área deve ser maior ou igual a zero' })
  area?: number;

  @IsNumber({}, { message: 'Valor bruto é obrigatório e deve ser um número' })
  @Min(0, { message: 'Valor bruto deve ser maior ou igual a zero' })
  valor_bruto!: number;

  @IsNumber(
    {},
    { message: 'Valor nominal é obrigatório e deve ser um número' },
  )
  @Min(0, { message: 'Valor nominal deve ser maior ou igual a zero' })
  valor_nominal!: number;

  @IsOptional()
  @IsNumber({}, { message: 'Valor entrada deve ser um número' })
  @Min(0, { message: 'Valor entrada deve ser maior ou igual a zero' })
  valor_entrada?: number;

  @IsOptional()
  @IsInt({ message: 'Quantidade de parcelas deve ser um número inteiro' })
  @Min(1, { message: 'Quantidade de parcelas deve ser maior que zero' })
  quantidade_parcelas?: number;

  @IsOptional()
  @IsNumber({}, { message: 'Correção deve ser um número' })
  @Min(0, { message: 'Correção deve ser maior ou igual a zero' })
  correcao?: number;

  @IsOptional()
  @IsString()
  condicoes_pagamento?: string;

  @IsOptional()
  @IsEnum(StatusTerreno, {
    message: 'Status deve ser: disponivel, reservado ou vendido',
  })
  status?: StatusTerreno;
}

