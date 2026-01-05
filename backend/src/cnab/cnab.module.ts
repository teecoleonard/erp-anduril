import { Module } from '@nestjs/common';
import { CnabController } from './cnab.controller';
import { CnabService } from './cnab.service';
import { BoletosModule } from '../boletos/boletos.module';

@Module({
  imports: [BoletosModule],
  controllers: [CnabController],
  providers: [CnabService],
  exports: [CnabService],
})
export class CnabModule {}

