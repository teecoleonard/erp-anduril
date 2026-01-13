import {
  Controller,
  Post,
  Body,
  HttpCode,
  HttpStatus,
  BadRequestException,
} from '@nestjs/common';
import * as fs from 'fs';
import { CnabService } from './cnab.service';
import { GerarRemessaDto } from './dto/gerar-remessa.dto';
import { ImportarRetornoDto } from './dto/importar-retorno.dto';
import { CreateRemessaSchema } from '../common/validators/schemas';

@Controller('cnab')
export class CnabController {
  constructor(private readonly cnabService: CnabService) {}

  /**
   * Gera arquivo de remessa CNAB 240
   * POST /cnab/remessa/gerar
   * 
   * Body:
   * {
   *   "boletoIds": [1, 2, 3],
   *   "banco_codigo": 756 // Opcional, usa BANCO_CODIGO do .env se não fornecido
   * }
   */
  @Post('remessa/gerar')
  @HttpCode(HttpStatus.CREATED)
  async gerarRemessa(@Body() body: any) {
    try {
      // Validar que boletoIds é um array de números
      const validated = CreateRemessaSchema.parse({
        boletoIds: body.boleto_ids || body.boletoIds,
      });

      const codigoBanco = body.banco_codigo
        ? String(body.banco_codigo)
        : undefined;

      const resultado = await this.cnabService.gerarRemessa(
        validated.boletoIds,
        codigoBanco,
        body.data_inicial,
        body.data_final,
        body.serie_titulos,
        body.nome_arquivo,
        body.extensao_arquivo,
      );

      // Ler o conteúdo do arquivo gerado
      let conteudo = '';
      try {
        conteudo = fs.readFileSync(resultado.arquivoPath, 'utf-8');
      } catch (error) {
        console.error('Erro ao ler arquivo:', error);
        // Mesmo se falhar, retorna o resultado (o arquivo está salvo)
        conteudo = '';
      }

      return {
        ...resultado,
        conteudo, // Conteúdo do arquivo para download direto
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      throw new BadRequestException(errorMessage);
    }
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

