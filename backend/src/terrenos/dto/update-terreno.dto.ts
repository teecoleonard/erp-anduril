import { PartialType } from '@nestjs/mapped-types';
import { CreateTerrenoDto } from './create-terreno.dto';

export class UpdateTerrenoDto extends PartialType(CreateTerrenoDto) {}

