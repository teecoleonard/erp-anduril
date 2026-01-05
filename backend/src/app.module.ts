import { Module } from '@nestjs/common';
import { DatabaseModule } from './database/database.module';
import { ClientesModule } from './clientes/clientes.module';
import { TerrenosModule } from './terrenos/terrenos.module';
import { ContratosModule } from './contratos/contratos.module';
import { BoletosModule } from './boletos/boletos.module';
import { CnabModule } from './cnab/cnab.module';
import { ExportacaoModule } from './exportacao/exportacao.module';
import { ConfigModule } from '@nestjs/config';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    DatabaseModule,
    ClientesModule,
    TerrenosModule,
    ContratosModule,
    BoletosModule,
    CnabModule,
    ExportacaoModule,
  ],
})
export class AppModule {}


