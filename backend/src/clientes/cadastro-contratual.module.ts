import { Module } from '@nestjs/common';
import { CadastroContratualController } from './cadastro-contratual.controller';
import { CadastroContratualService } from './cadastro-contratual.service';
import { CadastroSimplificadoService } from './cadastro-simplificado.service';

@Module({
  controllers: [CadastroContratualController],
  providers: [CadastroContratualService, CadastroSimplificadoService],
  exports: [CadastroContratualService, CadastroSimplificadoService],
})
export class CadastroContratualModule {}

