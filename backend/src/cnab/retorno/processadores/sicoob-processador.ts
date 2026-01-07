import { Injectable } from '@nestjs/common';
import { BaseProcessadorRetorno, ProcessamentoRetorno, DetalheProcessamento } from './base-processador.interface';

/**
 * Processador de retorno CNAB 240 para Sicoob
 * 
 * NOTA: Este é o único processador implementado no momento.
 * A estrutura permite adicionar outros bancos criando novas classes
 * que implementam a interface BaseProcessadorRetorno.
 */
@Injectable()
export class SicoobProcessadorRetorno implements BaseProcessadorRetorno {
  readonly codigoBanco = '756'; // Código do Sicoob
  readonly nomeBanco = 'Sicoob';

  detectarBanco(primeiraLinha: string): boolean {
    // Verificar se a primeira linha é um header de arquivo (tipo 0)
    // e se o código do banco é 756
    if (primeiraLinha.length < 3) {
      return false;
    }

    const tipoRegistro = primeiraLinha.charAt(7); // Posição 8 (0-indexed)
    const codigoBanco = primeiraLinha.substring(0, 3);

    return tipoRegistro === '0' && codigoBanco === '756';
  }

  processarArquivo(linhas: string[]): ProcessamentoRetorno {
    if (linhas.length === 0) {
      throw new Error('Arquivo de retorno vazio');
    }

    // Extrair dados do header
    const headerLinha = linhas[0];
    const dataRetorno = this.extrairData(headerLinha.substring(93, 101)); // Posições 94-101
    const numeroRetorno = headerLinha.substring(142, 172).trim(); // Posições 143-172

    const detalhes: DetalheProcessamento[] = [];
    let quantidadeBoletos = 0;
    let boletosLiquidados = 0;
    let boletosRejeitados = 0;

    // Processar linhas (ignorar header, trailers)
    for (let i = 1; i < linhas.length - 2; i++) {
      const linha = linhas[i];
      if (linha.length < 8) continue;

      const tipoRegistro = linha.charAt(7); // Posição 8
      const codigoSegmento = linha.length > 13 ? linha.charAt(13) : ''; // Posição 14

      // Processar segmento T (confirmação/rejeição)
      if (tipoRegistro === '3' && codigoSegmento === 'T') {
        quantidadeBoletos++;
        const detalhe = this.processarSegmentoT(linha);
        detalhes.push(detalhe);

        if (detalhe.status === 'liquidado') {
          boletosLiquidados++;
        } else if (detalhe.status === 'rejeitado') {
          boletosRejeitados++;
        }
      }
    }

    return {
      numeroRetorno: numeroRetorno || `RET${Date.now()}`,
      dataRetorno,
      quantidadeBoletos,
      boletosLiquidados,
      boletosRejeitados,
      detalhes,
    };
  }

  /**
   * Processa segmento T (confirmação/rejeição de pagamento)
   */
  private processarSegmentoT(linha: string): DetalheProcessamento {
    // Posições do segmento T CNAB 240
    const nossoNumero = linha.substring(37, 57).trim(); // Posições 38-57
    const numeroDocumento = linha.substring(58, 73).trim(); // Posições 59-73
    const codigoOcorrencia = linha.substring(15, 17).trim(); // Posições 16-17 (trim para remover espaços)
    const dataOcorrencia = linha.substring(137, 145); // Posições 138-145 (DDMMAAAA)
    const valorPago = linha.substring(77, 92); // Posições 78-92 (valor * 100)
    const motivoRejeicao = linha.substring(213, 223).trim(); // Posições 214-223

    // Determinar status baseado no código de ocorrência
    let status: 'liquidado' | 'rejeitado' | 'baixado' = 'rejeitado';
    let dataPagamento: string | undefined;
    let valorPagoNumero: number | undefined;

    // Códigos de ocorrência do Sicoob (exemplos - ajustar conforme documentação oficial)
    // 06 = Liquidação normal
    // 09 = Baixado
    // 17 = Liquidado após baixa
    // Outros = Rejeitado/Problema
    if (['06', '17'].includes(codigoOcorrencia)) {
      status = 'liquidado';
      dataPagamento = this.formatarDataRetorno(dataOcorrencia);
      valorPagoNumero = parseInt(valorPago) / 100;
    } else if (codigoOcorrencia === '09') {
      status = 'baixado';
    } else {
      status = 'rejeitado';
    }

    return {
      nossoNumero,
      numeroDocumento,
      dataPagamento,
      valorPago: valorPagoNumero,
      status,
      motivoRejeicao: motivoRejeicao || undefined,
      codigoOcorrencia,
    };
  }

  /**
   * Extrai e formata data do formato DDMMAAAA para YYYY-MM-DD
   */
  private extrairData(dataStr: string): string {
    if (dataStr.length !== 8) {
      return new Date().toISOString().split('T')[0];
    }

    const dia = dataStr.substring(0, 2);
    const mes = dataStr.substring(2, 4);
    const ano = dataStr.substring(4, 8);

    return `${ano}-${mes}-${dia}`;
  }

  /**
   * Formata data de retorno
   */
  private formatarDataRetorno(dataStr: string): string {
    return this.extrairData(dataStr);
  }
}

