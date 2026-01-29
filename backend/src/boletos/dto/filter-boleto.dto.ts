import { IsOptional, IsEnum, IsDateString, IsInt, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { StatusBoleto } from './update-boleto.dto';

export class FilterBoletoDto {
  @IsOptional()
  @IsEnum(StatusBoleto, {
    message: 'Status deve ser: aberto, liquidado, baixado, cancelado ou vencido',
  })
  status?: StatusBoleto;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'ID do contrato deve ser um número inteiro' })
  @Min(1, { message: 'ID do contrato deve ser maior que zero' })
  contrato_id?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'ID do cliente deve ser um número inteiro' })
  @Min(1, { message: 'ID do cliente deve ser maior que zero' })
  cliente_id?: number;

  @IsOptional()
  @IsDateString({}, { message: 'Data de vencimento deve ser uma data válida' })
  data_vencimento_inicio?: string;

  @IsOptional()
  @IsDateString({}, { message: 'Data de vencimento deve ser uma data válida' })
  data_vencimento_fim?: string;

  @IsOptional()
  @IsDateString({}, { message: 'Data de pagamento deve ser uma data válida' })
  data_pagamento_inicio?: string;

  @IsOptional()
  @IsDateString({}, { message: 'Data de pagamento deve ser uma data válida' })
  data_pagamento_fim?: string;
}

