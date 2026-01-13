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
import { TerrenosService } from './terrenos.service';
import { CreateTerrenoDto } from './dto/create-terreno.dto';
import { UpdateTerrenoDto } from './dto/update-terreno.dto';

@Controller('terrenos')
export class TerrenosController {
  constructor(private readonly terrenosService: TerrenosService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(@Body() createTerrenoDto: CreateTerrenoDto) {
    return this.terrenosService.create(createTerrenoDto);
  }

  @Get()
  findAll() {
    return this.terrenosService.findAll();
  }

  // IMPORTANTE: Rotas específicas devem vir ANTES de rotas genéricas com parâmetros
  // Caso contrário, /terrenos/alertas/reservados seria capturado por /terrenos/:id
  @Get('alertas/reservados')
  buscarTerrenosReservadosAlerta() {
    return this.terrenosService.buscarTerrenosReservadosAlerta();
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.terrenosService.findOne(id);
  }

  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateTerrenoDto: UpdateTerrenoDto,
  ) {
    return this.terrenosService.update(id, updateTerrenoDto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.terrenosService.remove(id);
  }
}
