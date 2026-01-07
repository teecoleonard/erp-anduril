import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  ParseIntPipe,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { CadastroContratualService } from './cadastro-contratual.service';
import { CreateCadastroContratualDto } from './dto/create-cadastro-contratual.dto';
import { UpdateCadastroContratualDto } from './dto/update-cadastro-contratual.dto';

@Controller('cadastro-contratual')
export class CadastroContratualController {
  constructor(private readonly cadastroContratualService: CadastroContratualService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(@Body() createDto: CreateCadastroContratualDto) {
    return this.cadastroContratualService.create(createDto);
  }

  @Get()
  findAll() {
    return this.cadastroContratualService.findAll();
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.cadastroContratualService.findOne(id);
  }

  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateDto: UpdateCadastroContratualDto,
  ) {
    return this.cadastroContratualService.update(id, updateDto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.cadastroContratualService.remove(id);
  }
}

