import {
  Controller,
  Get,
  Query,
  Res,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { Response } from 'express';
import { ExportacaoService } from './exportacao.service';
import { FilterBoletoDto } from '../boletos/dto/filter-boleto.dto';

@Controller('exportacao')
export class ExportacaoController {
  constructor(
    private readonly exportacaoService: ExportacaoService,
  ) {}

  @Get('clientes')
  @HttpCode(HttpStatus.OK)
  async exportarClientes(@Res() res: Response) {
    const buffer = await this.exportacaoService.exportarClientes();
    
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="clientes_${new Date().toISOString().split('T')[0]}.xlsx"`,
    );
    
    res.send(buffer);
  }

  @Get('boletos')
  @HttpCode(HttpStatus.OK)
  async exportarBoletos(
    @Query() filtros: FilterBoletoDto,
    @Res() res: Response,
  ) {
    const buffer = await this.exportacaoService.exportarBoletos(filtros);
    
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="boletos_${new Date().toISOString().split('T')[0]}.xlsx"`,
    );
    
    res.send(buffer);
  }

  @Get('relatorio-completo')
  @HttpCode(HttpStatus.OK)
  async exportarRelatorioCompleto(@Res() res: Response) {
    const buffer = await this.exportacaoService.exportarRelatorioCompleto();
    
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="relatorio_completo_${new Date().toISOString().split('T')[0]}.xlsx"`,
    );
    
    res.send(buffer);
  }
}
