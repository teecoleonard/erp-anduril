import { Controller } from '@nestjs/common';
import { ExportacaoService } from './exportacao.service';

@Controller('exportacao')
export class ExportacaoController {
  constructor(
    private readonly _exportacaoService: ExportacaoService,
  ) {}

  // Endpoints serão implementados na Fase 8
}

