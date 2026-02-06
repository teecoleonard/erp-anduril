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
  @IsOptional()
  @IsString()
  matricula?: string;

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

  @IsOptional()
  @IsString()
  logradouro?: string;

  @IsNumber({}, { message: 'Preço é obrigatório e deve ser um número' })
  @Min(0, { message: 'Preço deve ser maior ou igual a zero' })
  preco!: number;

  @IsOptional()
  @IsNumber({}, { message: 'Custo deve ser um número' })
  @Min(0, { message: 'Custo deve ser maior ou igual a zero' })
  custo?: number;

  @IsOptional()
  @IsString()
  condicoes_pagamento?: string;

  @IsOptional()
  @IsEnum(StatusTerreno, {
    message: 'Status deve ser: disponivel, reservado ou vendido',
  })
  status?: StatusTerreno;
}

