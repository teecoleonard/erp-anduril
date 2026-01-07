import { IsArray, IsInt, IsOptional, Min } from 'class-validator';

export class GerarRemessaDto {
  @IsArray({ message: 'Lista de IDs de boletos é obrigatória' })
  @IsInt({ each: true, message: 'Cada ID deve ser um número inteiro' })
  @Min(1, { each: true, message: 'Cada ID deve ser maior que zero' })
  boleto_ids!: number[];

  @IsOptional()
  @IsInt({ message: 'Código do banco deve ser um número inteiro' })
  banco_codigo?: number; // Opcional, usa BANCO_CODIGO do .env se não fornecido
}

