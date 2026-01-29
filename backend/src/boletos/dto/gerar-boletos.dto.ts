import {
  IsOptional,
  IsInt,
  IsArray,
  IsDateString,
  IsObject,
  Min,
  Max,
} from 'class-validator';

export class GerarBoletosDto {
  @IsOptional()
  @IsInt({ message: 'ID do contrato deve ser um número inteiro' })
  contrato_id?: number;

  @IsOptional()
  @IsArray({ message: 'IDs de contratos deve ser um array' })
  @IsInt({ each: true, message: 'Cada ID de contrato deve ser um número inteiro' })
  contrato_ids?: number[];

  @IsOptional()
  @IsArray({ message: 'Parcelas deve ser um array de números' })
  @IsInt({ each: true, message: 'Cada parcela deve ser um número inteiro' })
  parcelas?: number[];

  @IsOptional()
  @IsObject({ message: 'Boletos agrupados deve ser um objeto' })
  boletos_agrupados?: { [contrato_id: number]: number[] };

  @IsOptional()
  @IsInt({ message: 'Mês deve ser um número inteiro entre 1 e 12' })
  @Min(1, { message: 'Mês deve ser entre 1 e 12' })
  @Max(12, { message: 'Mês deve ser entre 1 e 12' })
  mes?: number;

  @IsOptional()
  @IsInt({ message: 'Ano deve ser um número inteiro' })
  @Min(2000, { message: 'Ano deve ser maior ou igual a 2000' })
  @Max(2100, { message: 'Ano deve ser menor ou igual a 2100' })
  ano?: number;

  @IsOptional()
  @IsDateString({}, { message: 'Data de vencimento início deve ser uma data válida' })
  data_vencimento_inicio?: string;

  @IsOptional()
  @IsDateString({}, { message: 'Data de vencimento fim deve ser uma data válida' })
  data_vencimento_fim?: string;
}

