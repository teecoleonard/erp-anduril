import { IsOptional, IsEnum, IsDateString } from 'class-validator';
import { StatusBoleto } from './update-boleto.dto';

export class FilterBoletoDto {
  @IsOptional()
  @IsEnum(StatusBoleto, {
    message: 'Status deve ser: aberto, liquidado, cancelado ou vencido',
  })
  status?: StatusBoleto;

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

