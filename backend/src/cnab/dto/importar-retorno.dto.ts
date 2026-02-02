import { IsString, IsNotEmpty, IsOptional } from 'class-validator';

export class ImportarRetornoDto {
  @IsString({ message: 'Caminho do arquivo é obrigatório' })
  @IsNotEmpty({ message: 'Caminho do arquivo não pode estar vazio' })
  @IsOptional()
  arquivo_path?: string;

  @IsString({ message: 'Conteúdo do arquivo deve ser string' })
  @IsOptional()
  arquivo_conteudo?: string;

  @IsString({ message: 'Conteúdo Base64 do arquivo deve ser string' })
  @IsOptional()
  arquivo_conteudo_base64?: string;

  @IsString({ message: 'Nome do arquivo deve ser string' })
  @IsOptional()
  arquivo_nome?: string;
}

