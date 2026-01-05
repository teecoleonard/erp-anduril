import { Controller } from '@nestjs/common';
import { ClientesService } from './clientes.service';

@Controller('clientes')
export class ClientesController {
  constructor(
    private readonly _clientesService: ClientesService,
  ) {}

  // Endpoints serão implementados na Fase 3
}

