import {
  Controller,
  Post,
  Body,
  HttpCode,
  HttpStatus,
  BadRequestException,
} from '@nestjs/common';
import { CnabService } from './cnab.service';
import { GerarRemessaDto } from './dto/gerar-remessa.dto';
import { ImportarRetornoDto } from './dto/importar-retorno.dto';

@Controller('cnab')
export class CnabController {
  constructor(private readonly cnabService: CnabService) {}

  /**
   * Gera arquivo de remessa CNAB 240
   * POST /cnab/remessa/gerar
   * 
   * Body:
   * {
   *   "boleto_ids": [1, 2, 3],
   *   "banco_codigo": 756 // Opcional, usa BANCO_CODIGO do .env se não fornecido
   * }
   */
  @Post('remessa/gerar')
  @HttpCode(HttpStatus.CREATED)
  async gerarRemessa(@Body() gerarRemessaDto: GerarRemessaDto) {
    const codigoBanco = gerarRemessaDto.banco_codigo
      ? String(gerarRemessaDto.banco_codigo)
      : undefined;

    return await this.cnabService.gerarRemessa(
      gerarRemessaDto.boleto_ids,
      codigoBanco,
    );
  }

  /**
   * Processa arquivo de retorno CNAB 240
   * POST /cnab/retorno/importar
   * 
   * Body:
   * {
   *   "arquivo_path": "caminho/para/arquivo.txt"
   * }
   * 
   * NOTA: Por enquanto, aceita apenas caminho do arquivo.
   * Upload de arquivo será implementado futuramente se necessário.
   */
  @Post('retorno/importar')
  @HttpCode(HttpStatus.OK)
  async importarRetorno(@Body() importarRetornoDto: ImportarRetornoDto) {
    if (!importarRetornoDto.arquivo_path) {
      throw new BadRequestException('Caminho do arquivo é obrigatório');
    }

    return await this.cnabService.processarRetorno(
      importarRetornoDto.arquivo_path,
    );
  }
}

