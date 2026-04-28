import { Module } from '@nestjs/common';
import { DatabaseModule } from './database/database.module';
import { CadastroContratualModule } from './clientes/cadastro-contratual.module';
import { TerrenosModule } from './terrenos/terrenos.module';
import { ContratosModule } from './contratos/contratos.module';
import { BoletosModule } from './boletos/boletos.module';
import { CnabModule } from './cnab/cnab.module';
import { ExportacaoModule } from './exportacao/exportacao.module';
import { ConfigModule as NestConfigModule } from '@nestjs/config';
import { LoggerModule } from './common/logger/logger.module';
import { BackupModule } from './backup/backup.module';
import { EmpresaModule } from './empresa/empresa.module';
import { ConfigModule } from './config/config.module';
import { HealthModule } from './health/health.module';
import { TestUtilsModule } from './common/test-utils/test-utils.module';
import { DevToolsModule } from './dev-tools/dev-tools.module';

@Module({
  imports: [
    NestConfigModule.forRoot({
      isGlobal: true,
    }),
    LoggerModule,
    ConfigModule,
    DatabaseModule,
    CadastroContratualModule,
    TerrenosModule,
    ContratosModule,
    BoletosModule,
    CnabModule,
    ExportacaoModule,
    BackupModule,
    EmpresaModule,
    HealthModule,
    TestUtilsModule,
    DevToolsModule,
  ],
})
export class AppModule {}


