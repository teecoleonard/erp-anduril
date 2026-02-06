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
import { ContratosService } from './contratos.service';
import { CreateContratoDto } from './dto/create-contrato.dto';
import { UpdateContratoDto } from './dto/update-contrato.dto';
import { UpdateReajusteDto } from './dto/update-reajuste.dto';
import { AjusteManualDto } from './dto/ajuste-manual.dto';

@Controller('contratos')
export class ContratosController {
  constructor(private readonly contratosService: ContratosService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(@Body() createContratoDto: CreateContratoDto) {
    return this.contratosService.create(createContratoDto);
  }

  @Get()
  findAll() {
    return this.contratosService.findAll();
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.contratosService.findOne(id);
  }

  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateContratoDto: UpdateContratoDto,
  ) {
    return this.contratosService.update(id, updateContratoDto);
  }

  @Post(':id/reajustar')
  @HttpCode(HttpStatus.OK)
  reajustar(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateReajusteDto: UpdateReajusteDto,
  ) {
    console.log(`\n📋 [CONTROLLER] POST /contratos/${id}/reajustar`);
    console.log(`[CONTROLLER] Body recebido:`, updateReajusteDto);
    return this.contratosService.aplicarReajuste(id, updateReajusteDto);
  }

  @Post(':id/ajuste-manual')
  @HttpCode(HttpStatus.OK)
  ajusteManual(
    @Param('id', ParseIntPipe) id: number,
    @Body() ajusteManualDto: AjusteManualDto,
  ) {
    console.log(`\n📋 [CONTROLLER] POST /contratos/${id}/ajuste-manual`);
    console.log(`[CONTROLLER] Body recebido:`, ajusteManualDto);
    return this.contratosService.aplicarAjusteManual(id, ajusteManualDto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.contratosService.remove(id);
  }

  @Post(':id/sincronizar-saldo')
  @HttpCode(HttpStatus.OK)
  sincronizarSaldo(@Param('id', ParseIntPipe) id: number) {
    console.log(`\n🔄 [CONTROLLER] POST /contratos/${id}/sincronizar-saldo`);
    return this.contratosService.sincronizarSaldoDevedor(id);
  }

  @Get('/dashboard/estatisticas')
  obterEstatisticas() {
    return this.contratosService.obterEstatisticasContratos();
  }

  @Get('/dashboard/reajuste-pendente')
  listarComReajustePendente() {
    return this.contratosService.listarComReajustePendente();
  }
}
