import {
  Controller,
  Get,
  Patch,
  Param,
  Body,
  Query,
  ParseIntPipe,
  Post,
} from '@nestjs/common';
import { BoletosService } from './boletos.service';
import { UpdateBoletoDto } from './dto/update-boleto.dto';
import { FilterBoletoDto } from './dto/filter-boleto.dto';

@Controller('boletos')
export class BoletosController {
  constructor(private readonly boletosService: BoletosService) {}

  @Get()
  findAll(@Query() filters: FilterBoletoDto) {
    return this.boletosService.findAll(filters);
  }

  // IMPORTANTE: Rotas específicas devem vir ANTES de rotas genéricas com parâmetros
  // Caso contrário, /boletos/contrato/123 tentaria fazer match com /boletos/:id primeiro
  @Get('contrato/:contrato_id')
  findByContrato(@Param('contrato_id', ParseIntPipe) contratoId: number) {
    return this.boletosService.findByContrato(contratoId);
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.boletosService.findOne(id);
  }

  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateBoletoDto: UpdateBoletoDto,
  ) {
    return this.boletosService.update(id, updateBoletoDto);
  }

  @Post(':id/gerar-codigo-barras')
  gerarCodigoBarras(@Param('id', ParseIntPipe) id: number) {
    return this.boletosService.gerarCodigoBarras(id);
  }
}
