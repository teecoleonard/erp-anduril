import { IsString, IsEmail, IsOptional, IsNumber } from 'class-validator';
import { IsCPFouCNPJ } from '../../common/validators/cpf-cnpj.validator.decorator';

export class CreateCadastroSimplificadoDto {
  @IsNumber({}, { message: 'ID do cadastro contratual é obrigatório' })
  cadastro_contratual_id!: number;

  @IsString({ message: 'Nome completo é obrigatório' })
  nome_completo!: string;

  @IsString({ message: 'CPF/CNPJ é obrigatório' })
  @IsCPFouCNPJ({ message: 'CPF/CNPJ inválido' })
  cpf_cnpj!: string;

  @IsOptional()
  @IsString()
  endereco?: string;

  @IsOptional()
  @IsString()
  bairro?: string;

  @IsOptional()
  @IsString()
  cidade?: string;

  @IsOptional()
  @IsString()
  uf?: string;

  @IsOptional()
  @IsString()
  cep?: string;

  @IsOptional()
  @IsEmail({}, { message: 'Email1 deve ter um formato válido' })
  email1?: string;

  @IsOptional()
  @IsEmail({}, { message: 'Email2 deve ter um formato válido' })
  email2?: string;

  @IsOptional()
  @IsString()
  telefone1?: string;
}

