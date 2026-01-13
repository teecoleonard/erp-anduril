import { Module } from '@nestjs/common';
import { DatabaseModule } from './database/database.module';
import { CadastroContratualModule } from './clientes/cadastro-contratual.module';
import { TerrenosModule } from './terrenos/terrenos.module';
import { ContratosModule } from './contratos/contratos.module';
import { BoletosModule } from './boletos/boletos.module';
import { CnabModule } from './cnab/cnab.module';
import { ExportacaoModule } from './exportacao/exportacao.module';
import { ConfigModule } from '@nestjs/config';
import { LoggerModule } from './common/logger/logger.module';
import { BackupModule } from './backup/backup.module';
import { EmpresaModule } from './empresa/empresa.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    LoggerModule,
    DatabaseModule,
    CadastroContratualModule,
    TerrenosModule,
    ContratosModule,
    BoletosModule,
    CnabModule,
    ExportacaoModule,
    BackupModule,
    EmpresaModule,
  ],
})
export class AppModule {}


