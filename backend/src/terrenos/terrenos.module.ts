import { Module } from '@nestjs/common';
import { TerrenosController } from './terrenos.controller';
import { TerrenosService } from './terrenos.service';

@Module({
  controllers: [TerrenosController],
  providers: [TerrenosService],
  exports: [TerrenosService],
})
export class TerrenosModule {}

