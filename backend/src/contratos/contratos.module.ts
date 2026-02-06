import { Module, forwardRef } from '@nestjs/common';
import { ContratosController } from './contratos.controller';
import { ContratosService } from './contratos.service';
import { CadastroContratualModule } from '../clientes/cadastro-contratual.module';
import { TerrenosModule } from '../terrenos/terrenos.module';
import { BoletosModule } from '../boletos/boletos.module';

@Module({
  imports: [CadastroContratualModule, TerrenosModule, forwardRef(() => BoletosModule)],
  controllers: [ContratosController],
  providers: [ContratosService],
  exports: [ContratosService],
})
export class ContratosModule {}

