import { Module } from '@nestjs/common';
import { ContratosController } from './contratos.controller';
import { ContratosService } from './contratos.service';
import { ClientesModule } from '../clientes/clientes.module';
import { TerrenosModule } from '../terrenos/terrenos.module';

@Module({
  imports: [ClientesModule, TerrenosModule],
  controllers: [ContratosController],
  providers: [ContratosService],
  exports: [ContratosService],
})
export class ContratosModule {}

