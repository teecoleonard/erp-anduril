import { Module } from '@nestjs/common';
import { ContratosController } from './contratos.controller';
import { ContratosService } from './contratos.service';
import { CadastroContratualModule } from '../clientes/cadastro-contratual.module';
import { TerrenosModule } from '../terrenos/terrenos.module';

@Module({
  imports: [CadastroContratualModule, TerrenosModule],
  controllers: [ContratosController],
  providers: [ContratosService],
  exports: [ContratosService],
})
export class ContratosModule {}

