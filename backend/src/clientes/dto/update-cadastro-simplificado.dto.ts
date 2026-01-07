import { PartialType } from '@nestjs/mapped-types';
import { CreateCadastroSimplificadoDto } from './create-cadastro-simplificado.dto';

export class UpdateCadastroSimplificadoDto extends PartialType(CreateCadastroSimplificadoDto) {}

