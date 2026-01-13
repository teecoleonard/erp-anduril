import { IsArray, IsInt, IsOptional, Min, IsString, IsDateString, IsIn, ArrayMaxSize, Matches } from 'class-validator';
import { Transform } from 'class-transformer';

export class GerarRemessaDto {
  @IsArray({ message: 'Lista de IDs de boletos é obrigatória' })
  @ArrayMaxSize(10000, { message: 'Máximo de 10.000 boletos por remessa' })
  @IsInt({ each: true, message: 'Cada ID deve ser um número inteiro' })
  @Min(1, { each: true, message: 'Cada ID deve ser maior que zero' })
  boleto_ids!: number[];

  @IsOptional()
  @IsInt({ message: 'Código do banco deve ser um número inteiro' })
  @Min(1, { message: 'Código do banco deve ser maior que zero' })
  banco_codigo?: number; // Opcional, usa BANCO_CODIGO do .env se não fornecido

  @IsOptional()
  @IsDateString({}, { message: 'Data inicial deve ser uma data válida no formato YYYY-MM-DD' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'Data inicial deve estar no formato YYYY-MM-DD' })
  @Transform(({ value }: { value: string }) => value?.trim?.() || value)
  data_inicial?: string; // Data inicial para filtro/documentação (formato YYYY-MM-DD, sem timezone)

  @IsOptional()
  @IsDateString({}, { message: 'Data final deve ser uma data válida no formato YYYY-MM-DD' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'Data final deve estar no formato YYYY-MM-DD' })
  @Transform(({ value }: { value: string }) => value?.trim?.() || value)
  data_final?: string; // Data final para filtro/documentação (formato YYYY-MM-DD, sem timezone)

  @IsOptional()
  @IsString({ message: 'Série dos títulos deve ser uma string' })
  @Transform(({ value }: { value: string }) => value?.trim?.() || value)
  serie_titulos?: string; // Série dos títulos para identificação

  @IsOptional()
  @IsString({ message: 'Nome do arquivo deve ser uma string' })
  @Matches(/^[a-zA-Z0-9._\-\s]{1,100}$/, { 
    message: 'Nome do arquivo deve conter apenas letras, números, pontos, hífens, underscores e espaços (máximo 100 caracteres)' 
  })
  @Transform(({ value }: { value: string }) => value?.trim?.() || value)
  nome_arquivo?: string; // Nome sugerido para o arquivo (será sanitizado no backend para prevenir path traversal)

  @IsOptional()
  @IsString({ message: 'Extensão do arquivo deve ser uma string' })
  @IsIn(['txt', 'REM'], { message: 'Extensão do arquivo deve ser "txt" ou "REM"' })
  extensao_arquivo?: 'txt' | 'REM'; // Extensão do arquivo: 'txt' ou 'REM' (padrão: 'txt')
}


