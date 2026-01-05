import { Controller } from '@nestjs/common';
import { TerrenosService } from './terrenos.service';

@Controller('terrenos')
export class TerrenosController {
  constructor(
    private readonly _terrenosService: TerrenosService,
  ) {}

  // Endpoints serão implementados na Fase 4
}

