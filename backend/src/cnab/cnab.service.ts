import { Injectable, Inject } from '@nestjs/common';
import { RemessaService } from './remessa/remessa.service';
import { RetornoService } from './retorno/retorno.service';
import { BackupService } from '../backup/backup.service';

@Injectable()
export class CnabService {
  constructor(
    private readonly remessaService: RemessaService,
    private readonly retornoService: RetornoService,
    @Inject(BackupService)
    private readonly backupService: BackupService,
  ) {}

  /**
   * Gera arquivo de remessa CNAB
   * Executa backup antes da operação crítica
   */
  async gerarRemessa(
    boletoIds: number[],
    codigoBanco?: string,
    dataInicial?: string,
    dataFinal?: string,
    serieTitulos?: string,
    nomeArquivo?: string,
    extensaoArquivo?: 'txt' | 'REM',
  ) {
    // Backup antes de gerar remessa (operação crítica)
    await this.backupService.backupAntesOperacaoCritica();
    
    return await this.remessaService.gerarRemessa(
      boletoIds,
      codigoBanco,
      dataInicial,
      dataFinal,
      serieTitulos,
      nomeArquivo,
      extensaoArquivo,
    );
  }

  /**
   * Processa arquivo de retorno CNAB
   * Executa backup antes da operação crítica
   */
  async processarRetorno(arquivoPath: string) {
    // Backup antes de processar retorno (operação crítica)
    await this.backupService.backupAntesOperacaoCritica();
    
    return await this.retornoService.processarRetorno(arquivoPath);
  }
}

