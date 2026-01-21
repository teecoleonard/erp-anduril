import { Module } from '@nestjs/common';
import { ExportacaoController } from './exportacao.controller';
import { ExportacaoService } from './exportacao.service';
import { ExportacaoInterceptor } from './exportacao.interceptor';
import { ExportacaoGateway } from './exportacao.gateway';
import { DatabaseModule } from '../database/database.module';
import { BoletosModule } from '../boletos/boletos.module';
import { ConfigModule } from '../config/config.module';
import { LoggerModule } from '../common/logger/logger.module';

@Module({
  imports: [DatabaseModule, BoletosModule, ConfigModule, LoggerModule],
  controllers: [ExportacaoController],
  providers: [ExportacaoGateway, ExportacaoService, ExportacaoInterceptor],
  exports: [ExportacaoGateway, ExportacaoService, ExportacaoInterceptor],
})
export class ExportacaoModule {}
