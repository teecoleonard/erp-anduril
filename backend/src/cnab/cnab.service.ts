import { Injectable } from '@nestjs/common';
import { RemessaService } from './remessa/remessa.service';
import { RetornoService } from './retorno/retorno.service';

@Injectable()
export class CnabService {
  constructor(
    private readonly remessaService: RemessaService,
    private readonly retornoService: RetornoService,
  ) {}

  /**
   * Gera arquivo de remessa CNAB
   */
  async gerarRemessa(boletoIds: number[], codigoBanco?: string) {
    return await this.remessaService.gerarRemessa(boletoIds, codigoBanco);
  }

  /**
   * Processa arquivo de retorno CNAB
   */
  async processarRetorno(arquivoPath: string) {
    return await this.retornoService.processarRetorno(arquivoPath);
  }
}

