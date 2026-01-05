import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';

@Injectable()
export class ContratosService {
  constructor(
    private readonly _databaseService: DatabaseService,
  ) {}

  // Métodos serão implementados na Fase 5
}

