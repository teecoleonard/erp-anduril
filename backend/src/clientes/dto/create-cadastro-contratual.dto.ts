import {
  IsString,
  IsEmail,
  IsOptional,
  Matches,
  MinLength,
  IsDateString,
  IsIn,
} from 'class-validator';
import { IsCPF, IsCPFouCNPJ } from '../../common/validators/cpf-cnpj.validator.decorator';

export class CreateCadastroContratualDto {
  // Dados básicos
  @IsString({ message: 'Nome completo é obrigatório' })
  @MinLength(3, { message: 'Nome completo deve ter pelo menos 3 caracteres' })
  nome_completo!: string;

  @IsOptional()
  @IsString()
  nacionalidade?: string;

  @IsOptional()
  @IsIn(['casado', 'uniao_estavel', 'solteiro', 'viuvo', 'divorciado', 'separado_judicialmente'], {
    message: 'Estado civil inválido',
  })
  estado_civil?: string;

  @IsOptional()
  @IsString()
  profissao?: string;

  @IsOptional()
  @IsDateString({}, { message: 'Data de nascimento deve estar no formato YYYY-MM-DD' })
  data_de_nascimento?: string;

  @IsOptional()
  @IsString()
  naturalidade?: string;

  @IsOptional()
  @IsString()
  nome_do_pai?: string;

  @IsOptional()
  @IsString()
  nome_da_mae?: string;

  @IsOptional()
  @IsString()
  rg?: string;

  @IsOptional()
  @IsString()
  orgao_emissor?: string;

  @IsString({ message: 'CPF/CNPJ é obrigatório' })
  @IsCPFouCNPJ({ message: 'CPF/CNPJ inválido' })
  cpf_cnpj!: string;

  // Endereço
  @IsOptional()
  @IsString()
  endereco_completo?: string;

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
  @IsEmail({}, { message: 'Email deve ter um formato válido' })
  email?: string;

  @IsOptional()
  @IsString()
  telefone?: string;

  // Dados do cônjuge/companheiro (apenas para casado ou união estável)
  @IsOptional()
  @IsString()
  nome_do_conjuge?: string;

  @IsOptional()
  @IsDateString({}, { message: 'Data do casamento deve estar no formato YYYY-MM-DD' })
  data_do_casamento?: string;

  @IsOptional()
  @IsString()
  regime_de_bens?: string;

  @IsOptional()
  @IsString()
  livro_do_casamento?: string;

  @IsOptional()
  @IsString()
  folhas?: string;

  @IsOptional()
  @IsString()
  termo_matricula?: string;

  @IsOptional()
  @IsString()
  cartorio_do_casamento?: string;

  @IsOptional()
  @IsIn(['sim', 'nao'], { message: 'Regime diferente de comunhão parcial deve ser "sim" ou "nao"' })
  regime_diferente_de_comunhao_parcial?: string;

  @IsOptional()
  @IsIn(['sim', 'nao'], { message: 'Escritura de pacto antenupcial deve ser "sim" ou "nao"' })
  escritura_de_pacto_antenupcial?: string;

  @IsOptional()
  @IsString()
  dados_de_registro_do_pacto?: string;

  @IsOptional()
  @IsIn(['sim', 'nao'], { message: 'União estável deve ser "sim" ou "nao"' })
  uniao_estavel?: string;

  @IsOptional()
  @IsString()
  dados_da_escritura_publica_de_uniao_estavel?: string;

  @IsOptional()
  @IsCPF({ message: 'CPF do cônjuge/companheiro inválido' })
  cpf_do_conjuge_companheiro?: string;

  @IsOptional()
  @IsString()
  rg_do_conjuge_companheiro?: string;

  @IsOptional()
  @IsString()
  orgao_emissor_do_conjuge_companheiro?: string;

  @IsOptional()
  @IsString()
  profissao_do_conjuge_companheiro?: string;

  @IsOptional()
  @IsDateString({}, { message: 'Data de nascimento do cônjuge deve estar no formato YYYY-MM-DD' })
  data_de_nascimento_do_conjuge_companheiro?: string;

  @IsOptional()
  @IsString()
  naturalidade_do_conjuge_companheiro?: string;

  @IsOptional()
  @IsEmail({}, { message: 'Email do cônjuge deve ter um formato válido' })
  email_do_conjuge_companheiro?: string;

  @IsOptional()
  @IsString()
  telefone_do_conjuge_companheiro?: string;
}

