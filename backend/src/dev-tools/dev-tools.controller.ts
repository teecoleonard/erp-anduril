import { BadRequestException, Controller, Get, Query } from '@nestjs/common';
import { DevToolsService } from './dev-tools.service';
import { DevLogSource } from './dev-tools.service';

@Controller('dev')
export class DevToolsController {
  constructor(private readonly devToolsService: DevToolsService) {}

  @Get('logs')
  listarLogs(
    @Query('limit') limit?: string,
    @Query('source') source?: string,
  ) {
    const limitNum = limit ? parseInt(limit, 10) : 200;

    if (Number.isNaN(limitNum) || limitNum < 1 || limitNum > 1000) {
      throw new BadRequestException('limit deve ser um número entre 1 e 1000');
    }

    const sourceNormalizado = (source || 'all') as DevLogSource;
    const fontesPermitidas: DevLogSource[] = ['all', 'stdout', 'combined', 'error'];
    if (!fontesPermitidas.includes(sourceNormalizado)) {
      throw new BadRequestException('source deve ser "all", "stdout", "combined" ou "error"');
    }

    return this.devToolsService.listarLogs(limitNum, sourceNormalizado);
  }
}
