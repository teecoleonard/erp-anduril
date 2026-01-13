import { Module } from '@nestjs/common';
import { ExportacaoController } from './exportacao.controller';
import { ExportacaoService } from './exportacao.service';
import { ExportacaoInterceptor } from './exportacao.interceptor';
import { DatabaseModule } from '../database/database.module';
import { BoletosModule } from '../boletos/boletos.module';
import { ConfigModule } from '../config/config.module';
import { LoggerModule } from '../common/logger/logger.module';

@Module({
  imports: [DatabaseModule, BoletosModule, ConfigModule, LoggerModule],
  controllers: [ExportacaoController],
  providers: [ExportacaoService, ExportacaoInterceptor],
  exports: [ExportacaoService, ExportacaoInterceptor],
})
export class ExportacaoModule {}
