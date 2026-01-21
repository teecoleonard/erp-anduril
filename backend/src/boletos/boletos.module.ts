import { Module } from '@nestjs/common';
import { BoletosController } from './boletos.controller';
import { BoletosService } from './boletos.service';
import { SicoobProvider } from './providers/sicoob.provider';
import { BancoProviderFactory } from './providers/banco-provider.factory';

@Module({
  controllers: [BoletosController],
  providers: [
    BoletosService,
    SicoobProvider,
    BancoProviderFactory,
  ],
  exports: [BoletosService, BancoProviderFactory],
})
export class BoletosModule {}

