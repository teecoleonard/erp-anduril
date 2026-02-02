import {
  Controller,
  Post,
  Get,
  Body,
  Query,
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
   *   "arquivo_path": "caminho/para/arquivo.txt"  (OPCIONAL - para backwards compatibility)
   *   "arquivo_conteudo": "conteúdo do arquivo",  (OPCIONAL - quando enviado pelo frontend)
   *   "arquivo_nome": "nome_do_arquivo.txt"       (OPCIONAL - nome do arquivo para referência)
   * }
   */
  @Post('retorno/importar')
  @HttpCode(HttpStatus.OK)
  async importarRetorno(@Body() importarRetornoDto: ImportarRetornoDto) {
    // Se houver conteúdo Base64, decodificar primeiro
    if (importarRetornoDto.arquivo_conteudo_base64) {
      try {
        const conteudoDecodificado = Buffer.from(importarRetornoDto.arquivo_conteudo_base64, 'base64').toString('binary');
        console.log('[CNAB CONTROLLER] Base64 decodificado - tamanho:', conteudoDecodificado.length);
        return await this.cnabService.processarRetornoConteudo(
          conteudoDecodificado,
          importarRetornoDto.arquivo_nome || 'retorno.txt'
        );
      } catch (error) {
        throw new BadRequestException('Erro ao decodificar Base64: ' + String(error));
      }
    }

    // Se houver conteúdo do arquivo, processar diretamente
    if (importarRetornoDto.arquivo_conteudo) {
      return await this.cnabService.processarRetornoConteudo(
        importarRetornoDto.arquivo_conteudo,
        importarRetornoDto.arquivo_nome || 'retorno.txt'
      );
    }

    // Caso contrário, usar arquivo_path (backwards compatibility - lê do sistema de arquivos)
    if (!importarRetornoDto.arquivo_path) {
      throw new BadRequestException('Caminho do arquivo ou conteúdo do arquivo é obrigatório');
    }

    return await this.cnabService.processarRetorno(
      importarRetornoDto.arquivo_path,
    );
  }

  /**
   * TESTE: Lê arquivo direto do disco para verificar se o problema é na transmissão JSON
   */
  @Post('retorno/teste-disco')
  @HttpCode(HttpStatus.OK)
  async testeDiscoDireto() {
    try {
      const caminhoArquivo = 'E:\\coisas\\SI\\projets\\erp\\backend\\json\\retorno_perfeito.txt';
      
      // Ler como UTF-8
      const conteudo = fs.readFileSync(caminhoArquivo, 'utf-8');
      
      console.log('[TESTE DISCO] Arquivo lido do disco');
      console.log('[TESTE DISCO] Total chars:', conteudo.length);
      console.log('[TESTE DISCO] CharCode[0]:', conteudo.charCodeAt(0), "=", conteudo.charAt(0));
      console.log('[TESTE DISCO] CharCode[140]:', conteudo.charCodeAt(140), "=", conteudo.charAt(140));
      console.log('[TESTE DISCO] CharCode[141]:', conteudo.charCodeAt(141), "=", conteudo.charAt(141));
      console.log('[TESTE DISCO] CharCode[142]:', conteudo.charCodeAt(142), "=", conteudo.charAt(142));
      console.log('[TESTE DISCO] CharCode[143]:', conteudo.charCodeAt(143), "=", conteudo.charAt(143));
      
      // Processar como retorno
      return await this.cnabService.processarRetornoConteudo(conteudo, 'retorno_perfeito.txt');
    } catch (error: any) {
      console.error('[TESTE DISCO] Erro:', error.message);
      throw new BadRequestException(`Erro ao ler arquivo: ${error.message}`);
    }
  }

  /**
   * Lista remessas CNAB ordenadas por data de geração (mais recentes primeiro)
   * GET /cnab/remessas?limit=10
   */
  @Get('remessas')
  @HttpCode(HttpStatus.OK)
  async listarRemessas(@Query('limit') limit?: string) {
    const limitNum = limit ? parseInt(limit, 10) : 10;
    if (isNaN(limitNum) || limitNum < 1 || limitNum > 100) {
      throw new BadRequestException('Limit deve ser um número entre 1 e 100');
    }
    return await this.cnabService.listarRemessas(limitNum);
  }

  /**
   * Lista retornos CNAB ordenados por data de processamento (mais recentes primeiro)
   * GET /cnab/retornos?limit=10
   */
  @Get('retornos')
  @HttpCode(HttpStatus.OK)
  async listarRetornos(@Query('limit') limit?: string) {
    const limitNum = limit ? parseInt(limit, 10) : 10;
    if (isNaN(limitNum) || limitNum < 1 || limitNum > 100) {
      throw new BadRequestException('Limit deve ser um número entre 1 e 100');
    }
    return await this.cnabService.listarRetornos(limitNum);
  }
}

