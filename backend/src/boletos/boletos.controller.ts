import { Controller } from '@nestjs/common';
import { BoletosService } from './boletos.service';

@Controller('boletos')
export class BoletosController {
  constructor(
    private readonly _boletosService: BoletosService,
  ) {}

  // Endpoints serão implementados na Fase 6
}

