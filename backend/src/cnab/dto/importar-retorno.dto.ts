import { IsString, IsNotEmpty } from 'class-validator';

export class ImportarRetornoDto {
  @IsString({ message: 'Caminho do arquivo é obrigatório' })
  @IsNotEmpty({ message: 'Caminho do arquivo não pode estar vazio' })
  arquivo_path!: string;
}

