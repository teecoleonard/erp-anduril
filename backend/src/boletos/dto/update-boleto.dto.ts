import {
  IsOptional,
  IsEnum,
  IsDateString,
  IsString,
  IsInt,
} from 'class-validator';

export enum StatusBoleto {
  ABERTO = 'aberto',
  LIQUIDADO = 'liquidado', // Apenas para liquidação via retorno CNAB
  BAIXADO = 'baixado', // Para liquidação manual
  CANCELADO = 'cancelado',
  VENCIDO = 'vencido',
}

export class UpdateBoletoDto {
  @IsOptional()
  @IsEnum(StatusBoleto, {
    message: 'Status deve ser: aberto, liquidado, baixado, cancelado ou vencido',
  })
  status?: StatusBoleto;

  @IsOptional()
  @IsDateString({}, { message: 'Data de pagamento deve ser uma data válida' })
  data_pagamento?: string;

  @IsOptional()
  @IsString()
  observacoes?: string;
  
  @IsOptional()
  @IsInt({ message: 'Dia do vencimento deve ser um número inteiro' })
  dia_do_vencimento?: number; // Dia do mês para vencimento de boletos
}

