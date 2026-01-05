import { Controller } from '@nestjs/common';
import { ContratosService } from './contratos.service';

@Controller('contratos')
export class ContratosController {
  constructor(
    private readonly _contratosService: ContratosService,
  ) {}

  // Endpoints serão implementados na Fase 5
}

