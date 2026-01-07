import { Module } from '@nestjs/common';
import { ExportacaoController } from './exportacao.controller';
import { ExportacaoService } from './exportacao.service';
import { DatabaseModule } from '../database/database.module';
import { BoletosModule } from '../boletos/boletos.module';

@Module({
  imports: [DatabaseModule, BoletosModule],
  controllers: [ExportacaoController],
  providers: [ExportacaoService],
  exports: [ExportacaoService],
})
export class ExportacaoModule {}

