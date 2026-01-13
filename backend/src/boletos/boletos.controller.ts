import {
  Controller,
  Get,
  Patch,
  Param,
  Body,
  Query,
  ParseIntPipe,
  Post,
  Delete,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { BoletosService } from './boletos.service';
import { UpdateBoletoDto } from './dto/update-boleto.dto';
import { FilterBoletoDto } from './dto/filter-boleto.dto';
import { GerarBoletosDto } from './dto/gerar-boletos.dto';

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

  // IMPORTANTE: Rotas com paths estáticos devem vir ANTES de rotas com parâmetros dinâmicos
  // Caso contrário, /boletos/gerar-manualmente seria capturado por /boletos/:id/gerar-codigo-barras
  @Post('gerar-manualmente')
  gerarBoletosManualmente(@Body() gerarBoletosDto: GerarBoletosDto) {
    return this.boletosService.gerarBoletosManualmente(gerarBoletosDto);
  }

  @Post(':id/gerar-codigo-barras')
  gerarCodigoBarras(@Param('id', ParseIntPipe) id: number) {
    return this.boletosService.gerarCodigoBarras(id);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.boletosService.remove(id);
  }
}
