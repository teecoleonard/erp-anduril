import { PartialType } from '@nestjs/mapped-types';
import { CreateCadastroContratualDto } from './create-cadastro-contratual.dto';

export class UpdateCadastroContratualDto extends PartialType(CreateCadastroContratualDto) {}

