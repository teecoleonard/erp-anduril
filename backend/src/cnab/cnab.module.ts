import { Module } from '@nestjs/common';
import { CnabController } from './cnab.controller';
import { CnabService } from './cnab.service';
import { BoletosModule } from '../boletos/boletos.module';
import { CadastroContratualModule } from '../clientes/cadastro-contratual.module';
import { BackupModule } from '../backup/backup.module';
import { RemessaService } from './remessa/remessa.service';
import { RetornoService } from './retorno/retorno.service';
import { SicoobGeradorRemessa } from './remessa/geradores/sicoob-gerador';
import { SicoobProcessadorRetorno } from './retorno/processadores/sicoob-processador';
import { BoletoAtualizador } from './retorno/atualizadores/boleto-atualizador';

@Module({
  imports: [BoletosModule, CadastroContratualModule, BackupModule],
  controllers: [CnabController],
  providers: [
    CnabService,
    RemessaService,
    RetornoService,
    SicoobGeradorRemessa,
    SicoobProcessadorRetorno,
    BoletoAtualizador,
    // ============================================
    // ADICIONAR NOVOS GERADORES/PROCESSADORES AQUI NO FUTURO
    // ============================================
    // Exemplo:
    // BancoDoBrasilGeradorRemessa,
    // BancoDoBrasilProcessadorRetorno,
  ],
  exports: [CnabService],
})
export class CnabModule {}

