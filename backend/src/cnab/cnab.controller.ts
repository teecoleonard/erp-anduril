import { Controller } from '@nestjs/common';
import { CnabService } from './cnab.service';

@Controller('cnab')
export class CnabController {
  constructor(
    private readonly _cnabService: CnabService,
  ) {}

  // Endpoints serão implementados na Fase 7
}

