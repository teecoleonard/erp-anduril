import { IsDateString } from 'class-validator';

export class AjusteManualDto {
  @IsDateString({}, { message: 'Data de vencimento deve ser uma data válida' })
  data_vencimento!: string; // Nova data de vencimento para contrato especial
}
