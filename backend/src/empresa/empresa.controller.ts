import { Controller, Get, Put, Body, HttpCode, HttpStatus } from '@nestjs/common';
import { EmpresaService, UpdateDadosEmpresaDto } from './empresa.service';

@Controller('empresa')
export class EmpresaController {
  constructor(private readonly empresaService: EmpresaService) {}

  @Get()
  @HttpCode(HttpStatus.OK)
  async getDadosEmpresa() {
    return this.empresaService.findOne();
  }

  @Put()
  @HttpCode(HttpStatus.OK)
  async updateDadosEmpresa(@Body() updateDto: UpdateDadosEmpresaDto) {
    return this.empresaService.update(updateDto);
  }
}
