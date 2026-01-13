import { Controller, Get, Post, Body, BadRequestException } from '@nestjs/common';
import { ConfigService } from './config.service';

interface SetExportacaoPastaDto {
  pasta: string;
}

@Controller('config')
export class ConfigController {
  constructor(private readonly configService: ConfigService) {}

  @Get('exportacao-pasta')
  getExportacaoPasta() {
    const pasta = this.configService.getExportacaoPasta();
    return {
      pasta: pasta || null,
    };
  }

  @Post('exportacao-pasta')
  setExportacaoPasta(@Body() dto: SetExportacaoPastaDto) {
    try {
      this.configService.setExportacaoPasta(dto.pasta);
      return {
        message: 'Pasta de exportação configurada com sucesso',
        pasta: dto.pasta,
      };
    } catch (error) {
      throw new BadRequestException(
        error instanceof Error ? error.message : 'Erro ao configurar pasta de exportação',
      );
    }
  }
}
