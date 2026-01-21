import {
  Controller,
  Get,
  Post,
  Query,
  Res,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { Response } from 'express';
import { Observable } from 'rxjs';
import { ExportacaoService } from './exportacao.service';
import { ExportacaoGateway } from './exportacao.gateway';
import { FilterBoletoDto } from '../boletos/dto/filter-boleto.dto';

@Controller('exportacao')
export class ExportacaoController {
  constructor(
    private readonly exportacaoService: ExportacaoService,
    private readonly exportacaoGateway: ExportacaoGateway,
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

  @Get('terrenos')
  @HttpCode(HttpStatus.OK)
  async exportarTerrenos(@Res() res: Response) {
    const buffer = await this.exportacaoService.exportarTerrenos();
    
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="terrenos_${new Date().toISOString().split('T')[0]}.xlsx"`,
    );
    
    res.send(buffer);
  }

  @Get('contratos')
  @HttpCode(HttpStatus.OK)
  async exportarContratos(@Res() res: Response) {
    const buffer = await this.exportacaoService.exportarContratos();
    
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="contratos_${new Date().toISOString().split('T')[0]}.xlsx"`,
    );
    
    res.send(buffer);
  }

  @Get('boletos')
  @HttpCode(HttpStatus.OK)
  async exportarBoletos(@Query() filters: FilterBoletoDto, @Res() res: Response) {
    const buffer = await this.exportacaoService.exportarBoletos(filters);
    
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

  @Post('forcar-atualizacao')
  @HttpCode(HttpStatus.OK)
  async forcarAtualizacao() {
    await this.exportacaoService.forcarAtualizacao();
    return {
      message: 'Arquivos Excel atualizados com sucesso',
    };
  }

  @Get('events')
  events(@Res() res: Response): Observable<MessageEvent> {
    // Configurar headers para SSE
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');

    const events$ = this.exportacaoGateway.getEvents();
    
    // Subscrever e enviar eventos
    events$.subscribe({
      next: (event) => {
        res.write(`data: ${JSON.stringify(event.data)}\n\n`);
      },
      error: (err) => {
        console.error('Erro no stream SSE:', err);
        res.end();
      },
      complete: () => {
        res.end();
      },
    });

    return events$;
  }
}
