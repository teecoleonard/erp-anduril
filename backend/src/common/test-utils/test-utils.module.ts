import { Module } from '@nestjs/common';
import { TestUtilsController } from './test-utils.controller';
import { ContratosModule } from '../../contratos/contratos.module';
import { DatabaseModule } from '../../database/database.module';

@Module({
  imports: [ContratosModule, DatabaseModule],
  controllers: [TestUtilsController],
})
export class TestUtilsModule {}
