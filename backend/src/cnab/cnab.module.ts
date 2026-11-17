import { Module, forwardRef } from '@nestjs/common';
import { CnabController } from './cnab.controller';
import { CnabService } from './cnab.service';
import { BoletosModule } from '../boletos/boletos.module';
import { ContratosModule } from '../contratos/contratos.module';
import { CadastroContratualModule } from '../clientes/cadastro-contratual.module';
import { EmpresaModule } from '../empresa/empresa.module';
import { RemessaService } from './remessa/remessa.service';
import { RetornoService } from './retorno/retorno.service';
import { SicoobGeradorRemessa } from './remessa/geradores/sicoob-gerador';
import { SicoobProcessadorRetorno } from './retorno/processadores/sicoob-processador';
import { BoletoAtualizador } from './retorno/atualizadores/boleto-atualizador';

/**
 * Ciclo de Dependência:
 * CnabModule (RemessaService) depende de EmpresaModule (EmpresaService)
 * EmpresaModule possivelmente também depende de CnabModule ou módulos relacionados
 * 
 * Solução: Usar forwardRef() para criar uma referência para resolução em tempo de execução.
 * Isso permite que o NestJS resolva as dependências mesmo com ciclos.
 * 
 * Alternativa futura: Extrair interfaces compartilhadas para um módulo separado (shared/common)
 * e remoção do forwardRef se a arquitetura permitir.
 */
@Module({
  imports: [BoletosModule, ContratosModule, CadastroContratualModule, forwardRef(() => EmpresaModule)],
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

