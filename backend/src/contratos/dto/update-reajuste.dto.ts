import { IsNumber, IsDateString, IsOptional, Min } from 'class-validator';

export class UpdateReajusteDto {
  @IsNumber({}, { message: 'Índice de reajuste deve ser um número' })
  @Min(0, { message: 'Índice de reajuste deve ser maior ou igual a zero' })
  indice_de_reajuste!: number;

  @IsOptional()
  @IsDateString({}, { message: 'Data do reajuste deve ser uma data válida' })
  data_do_reajuste?: string; // Data do reajuste (padrão: hoje)
}
