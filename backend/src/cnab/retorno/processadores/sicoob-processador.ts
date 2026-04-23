import { Injectable } from '@nestjs/common';
import { BaseProcessadorRetorno, ProcessamentoRetorno, DetalheProcessamento } from './base-processador.interface';
import {
  SegmentoT,
  SegmentoU,
  HeaderArquivoRetorno,
  HeaderLoteRetorno,
  TrailerLoteRetorno,
  TrailerArquivoRetorno,
} from '../../models';

/**
 * Processador de retorno CNAB 240 para Sicoob
 * 
 * Conforme Layout do Arquivo de Retorno - CNAB240 (Sicoob)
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
    console.log('[SICOOB DETECTAR] Linha recebida:', {
      tamanho: primeiraLinha.length,
      primeiros50: primeiraLinha.substring(0, 50),
    });

    if (primeiraLinha.length < 8) {
      console.log('[SICOOB DETECTAR] Erro: linha menor que 8 caracteres');
      return false;
    }

    const tipoRegistro = primeiraLinha.charAt(7); // Posição 8 (0-indexed)
    const codigoBanco = primeiraLinha.substring(0, 3);
    const codigoRemessaRetorno = primeiraLinha.charAt(142); // Posição 143

    console.log('[SICOOB DETECTAR] Valores extraidos:', {
      tipoRegistro: tipoRegistro,
      codigoBanco: codigoBanco,
      codigoRemessaRetorno: codigoRemessaRetorno,
      linhaCompleta: primeiraLinha,
      tamanhoLinha: primeiraLinha.length,
      pos142: `'${codigoRemessaRetorno}'`,
    });

    const isValido = tipoRegistro === '0' && codigoBanco === '756' && codigoRemessaRetorno === '2';
    console.log('[SICOOB DETECTAR] Validacoes:', {
      tipo0: tipoRegistro === '0',
      banco756: codigoBanco === '756',
      retorno2: codigoRemessaRetorno === '2',
      resultado: isValido,
    });

    return isValido;
  }

  processarArquivo(linhas: string[]): ProcessamentoRetorno {
    if (linhas.length === 0) {
      throw new Error('Arquivo de retorno vazio');
    }

    // Validar que o arquivo tem pelo menos 4 linhas (header arquivo, header lote, trailer lote, trailer arquivo)
    if (linhas.length < 4) {
      throw new Error(
        `Arquivo de retorno inválido: esperado no mínimo 4 linhas (header arquivo, header lote, trailer lote, trailer arquivo), mas encontrado ${linhas.length} linha(s)`,
      );
    }

    // Validar que as linhas têm tamanho mínimo (240 caracteres para CNAB 240)
    if (linhas[0].length < 240) {
      throw new Error(
        `Arquivo de retorno inválido: linha 1 (header arquivo) deve ter 240 caracteres, mas tem ${linhas[0].length}`,
      );
    }

    console.log('[SICOOB PROCESSADOR] Iniciando processamento de arquivo retorno', {
      totalLinhas: linhas.length,
      linhaHeader: linhas[0].substring(0, 50),
    });

    // Processar Header do Arquivo (linha 0) - TODOS OS CAMPOS
    const headerArquivo = this.processarHeaderArquivo(linhas[0]);
    
    // Validar que existe header de lote
    if (linhas[1].length < 240) {
      throw new Error(
        `Arquivo de retorno inválido: linha 2 (header lote) deve ter 240 caracteres, mas tem ${linhas[1].length}`,
      );
    }
    
    // Processar Header de Lote (linha 1) - TODOS OS CAMPOS
    const headerLote = this.processarHeaderLote(linhas[1]);

    const detalhes: DetalheProcessamento[] = [];
    let quantidadeBoletos = 0;
    let boletosConfirmados = 0;
    let boletosLiquidados = 0;
    let boletosAposBaixa = 0;
    let boletosBaixados = 0;
    let boletosEmCarteira = 0;
    let boletosRejeitados = 0;

    // Processar linhas de detalhe (ignorar header arquivo, header lote, trailers)
    // Estrutura: Header Arquivo (0), Header Lote (1), Segmentos T/U (2...), Trailer Lote (n-2), Trailer Arquivo (n-1)
    let i = 2; // Começar após header arquivo e header lote
    while (i < linhas.length - 2) { // Parar antes dos trailers
      const linha = linhas[i];
      if (linha.length < 14) {
        i++;
        continue;
      }

      const tipoRegistro = linha.charAt(7); // Posição 8
      const codigoSegmento = linha.charAt(13); // Posição 14

      // Processar segmento T (retorno de títulos)
      if (tipoRegistro === '3' && codigoSegmento === 'T') {
        const segmentoT = this.processarSegmentoT(linha);
        
        // Verificar se há segmento U na próxima linha
        let segmentoU: SegmentoU | null = null;
        if (i + 1 < linhas.length - 2) {
          const proximaLinha = linhas[i + 1];
          if (proximaLinha.length >= 14) {
            const proximoTipoRegistro = proximaLinha.charAt(7);
            const proximoCodigoSegmento = proximaLinha.charAt(13);
            if (proximoTipoRegistro === '3' && proximoCodigoSegmento === 'U') {
              segmentoU = this.processarSegmentoU(proximaLinha);
              i++; // Avançar para pular o segmento U
            }
          }
        }

        // Criar detalhe combinando T e U
        const detalhe = this.combinarDetalhes(segmentoT, segmentoU);
        detalhes.push(detalhe);
        quantidadeBoletos++;

        console.log('[SICOOB PROCESSADOR] Detalhe criado', {
          nossoNumero: detalhe.nossoNumero,
          status: detalhe.status,
        });

        // Contar por status
        if (detalhe.status === 'confirmado') {
          boletosConfirmados++;
        } else if (detalhe.status === 'liquidado') {
          boletosLiquidados++;
        } else if (detalhe.status === 'apos_baixa') {
          boletosAposBaixa++;
        } else if (detalhe.status === 'baixado') {
          boletosBaixados++;
        } else if (detalhe.status === 'em_carteira') {
          boletosEmCarteira++;
        } else if (detalhe.status === 'rejeitado') {
          boletosRejeitados++;
        }
      }

      i++;
    }

    console.log('[SICOOB PROCESSADOR] Arquivo processado com sucesso', {
      quantidadeBoletos,
      boletosConfirmados,
      boletosLiquidados,
      boletosAposBaixa,
      boletosBaixados,
      boletosEmCarteira,
      boletosRejeitados,
    });

    // Processar Trailer de Lote (penúltima linha) - TODOS OS CAMPOS
    // Validar que a penúltima linha é realmente um trailer de lote (tipo 5)
    const linhaTrailerLote = linhas[linhas.length - 2];
    if (linhaTrailerLote.length < 8 || linhaTrailerLote.charAt(7) !== '5') {
      throw new Error(
        `Arquivo de retorno inválido: penúltima linha deveria ser Trailer de Lote (tipo 5), mas tipo de registro é '${linhaTrailerLote.charAt(7) || 'indefinido'}'`,
      );
    }
    const trailerLote = this.processarTrailerLote(linhaTrailerLote);

    // Processar Trailer de Arquivo (última linha) - TODOS OS CAMPOS
    // Validar que a última linha é realmente um trailer de arquivo (tipo 9)
    const linhaTrailerArquivo = linhas[linhas.length - 1];
    if (linhaTrailerArquivo.length < 8 || linhaTrailerArquivo.charAt(7) !== '9') {
      throw new Error(
        `Arquivo de retorno inválido: última linha deveria ser Trailer de Arquivo (tipo 9), mas tipo de registro é '${linhaTrailerArquivo.charAt(7) || 'indefinido'}'`,
      );
    }
    const trailerArquivo = this.processarTrailerArquivo(linhaTrailerArquivo);
    const numeroRemessaRetornoValido = this.extrairNumeroRetornoValido(headerLote.numeroRemessaRetorno);
    const numeroSequencialArquivoValido = this.extrairNumeroRetornoValido(
      headerArquivo.numeroSequencialArquivo,
    );

    return {
      numeroRetorno:
        numeroRemessaRetornoValido ||
        numeroSequencialArquivoValido ||
        `RET${Date.now()}`,
      dataRetorno: this.formatarData(headerArquivo.dataGeracao),
      quantidadeBoletos,
      boletosConfirmados,
      boletosLiquidados,
      boletosAposBaixa,
      boletosBaixados,
      boletosEmCarteira,
      boletosRejeitados,
      detalhes,
      headerRetorno: {
        numeroInscricao: headerArquivo.numeroInscricao,
        dataGeracao: headerArquivo.dataGeracao,
        nomeEmpresa: headerArquivo.nomeEmpresa,
      },
    };
  }

  /**
   * Processa Header do Arquivo de Retorno - TODOS OS CAMPOS
   */
  private processarHeaderArquivo(linha: string): HeaderArquivoRetorno {
    return {
      codigoBanco: linha.substring(0, 3), // Pos 1-3
      loteServico: linha.substring(3, 7), // Pos 4-7
      tipoRegistro: linha.charAt(7), // Pos 8
      filler1: linha.substring(8, 17), // Pos 9-17
      tipoInscricao: linha.charAt(17), // Pos 18
      numeroInscricao: linha.substring(18, 32).trim(), // Pos 19-32
      codigoConvenio: linha.substring(32, 52).trim(), // Pos 33-52
      agencia: linha.substring(52, 57), // Pos 53-57
      digitoAgencia: linha.charAt(57), // Pos 58
      numeroConta: linha.substring(58, 70), // Pos 59-70
      digitoConta: linha.charAt(70), // Pos 71
      digitoAgenciaConta: linha.charAt(71), // Pos 72
      nomeEmpresa: linha.substring(72, 102).trim(), // Pos 73-102
      nomeBanco: linha.substring(102, 132).trim(), // Pos 103-132
      filler2: linha.substring(132, 142), // Pos 133-142
      codigoRemessaRetorno: linha.charAt(142), // Pos 143
      dataGeracao: linha.substring(143, 151), // Pos 144-151 (DDMMAAAA)
      horaGeracao: linha.substring(151, 157), // Pos 152-157 (HHMMSS)
      numeroSequencialArquivo: linha.substring(157, 163).trim(), // Pos 158-163
      versaoLayout: linha.substring(163, 166), // Pos 164-166
      densidadeGravacao: linha.substring(166, 171), // Pos 167-171
      reservadoBanco: linha.substring(171, 191).trim(), // Pos 172-191
      reservadoEmpresa: linha.substring(191, 211).trim(), // Pos 192-211
      filler3: linha.substring(211, 240), // Pos 212-240
    };
  }

  /**
   * Processa Header de Lote de Retorno - TODOS OS CAMPOS
   */
  private processarHeaderLote(linha: string): HeaderLoteRetorno {
    return {
      codigoBanco: linha.substring(0, 3), // Pos 1-3
      loteServico: linha.substring(3, 7), // Pos 4-7
      tipoRegistro: linha.charAt(7), // Pos 8
      tipoOperacao: linha.charAt(8), // Pos 9
      tipoServico: linha.substring(9, 11), // Pos 10-11
      filler1: linha.substring(11, 13), // Pos 12-13
      versaoLayoutLote: linha.substring(13, 16), // Pos 14-16
      filler2: linha.charAt(16), // Pos 17
      tipoInscricao: linha.charAt(17), // Pos 18
      numeroInscricao: linha.substring(18, 33).trim(), // Pos 19-33
      codigoConvenio: linha.substring(33, 53).trim(), // Pos 34-53
      agencia: linha.substring(53, 58), // Pos 54-58
      digitoAgencia: linha.charAt(58), // Pos 59
      numeroConta: linha.substring(59, 71), // Pos 60-71
      digitoConta: linha.charAt(71), // Pos 72
      digitoAgenciaConta: linha.charAt(72), // Pos 73
      nomeEmpresa: linha.substring(73, 103).trim(), // Pos 74-103
      mensagem1: linha.substring(103, 143).trim(), // Pos 104-143
      mensagem2: linha.substring(143, 183).trim(), // Pos 144-183
      numeroRemessaRetorno: linha.substring(183, 191).trim(), // Pos 184-191
      dataGravacao: linha.substring(191, 199), // Pos 192-199 (DDMMAAAA)
      dataCredito: linha.substring(199, 207), // Pos 200-207 (DDMMAAAA)
      filler3: linha.substring(207, 240), // Pos 208-240
    };
  }

  /**
   * Processa segmento T (retorno de títulos)
   */
  private processarSegmentoT(linha: string): SegmentoT {
    return {
      codigoBanco: linha.substring(0, 3), // Pos 1-3
      loteServico: linha.substring(3, 7), // Pos 4-7
      tipoRegistro: linha.charAt(7), // Pos 8
      numeroSequencialRegistro: linha.substring(8, 13), // Pos 9-13
      codigoSegmento: linha.charAt(13), // Pos 14
      filler1: linha.charAt(14), // Pos 15
      codigoMovimentoRetorno: linha.substring(15, 17), // Pos 16-17
      agencia: linha.substring(17, 22), // Pos 18-22
      digitoAgencia: linha.charAt(22), // Pos 23
      numeroConta: linha.substring(23, 35), // Pos 24-35
      digitoConta: linha.charAt(35), // Pos 36
      digitoAgenciaConta: linha.charAt(36), // Pos 37
      nossoNumero: linha.substring(37, 57).trim(), // Pos 38-57
      codigoCarteira: linha.charAt(57), // Pos 58
      numeroDocumento: linha.substring(58, 73).trim(), // Pos 59-73
      dataVencimento: linha.substring(73, 81), // Pos 74-81 (DDMMAAAA)
      valorTitulo: linha.substring(81, 96), // Pos 82-96 (13 bytes com 2 decimais)
      numeroBancoCobradorRecebedor: linha.substring(96, 99), // Pos 97-99
      agenciaCobradora: linha.substring(99, 104), // Pos 100-104
      digitoAgenciaCobradora: linha.charAt(104), // Pos 105
      identificacaoTituloEmpresa: linha.substring(105, 130).trim(), // Pos 106-130
      codigoMoeda: linha.substring(130, 132), // Pos 131-132
      tipoInscricaoPagador: linha.charAt(132), // Pos 133
      numeroInscricaoPagador: linha.substring(133, 148).trim(), // Pos 134-148
      nomePagador: linha.substring(148, 188).trim(), // Pos 149-188
      numeroContrato: linha.substring(188, 198).trim(), // Pos 189-198
      valorTarifaCustas: linha.substring(198, 213), // Pos 199-213 (13 bytes com 2 decimais)
      motivoOcorrencia: linha.substring(213, 223).trim(), // Pos 214-223
      filler2: linha.substring(223, 240), // Pos 224-240
    };
  }

  /**
   * Processa segmento U (valores do retorno)
   */
  private processarSegmentoU(linha: string): SegmentoU {
    console.log('[SEGMENTO U DEBUG] Tamanho da linha:', linha.length);
    console.log('[SEGMENTO U DEBUG] Conteúdo completo:', linha);
    
    // Debug detalhado de cada posição
    const debug = {
      'Pos 0-3 (banco)': linha.substring(0, 3),
      'Pos 3-7 (lote)': linha.substring(3, 7),
      'Pos 7 (tipo)': linha.charAt(7),
      'Pos 8-13 (seq)': linha.substring(8, 13),
      'Pos 13 (segmento)': linha.charAt(13),
      'Pos 14 (filler)': linha.charAt(14),
      'Pos 15-17 (codigo movimento)': linha.substring(15, 17),
      'Pos 17-32 (juros)': linha.substring(17, 32),
      'Pos 32-47 (desconto)': linha.substring(32, 47),
      'Pos 47-62 (abatimento)': linha.substring(47, 62),
      'Pos 62-77 (IOF)': linha.substring(62, 77),
      'Pos 77-92 (VALOR PAGO)': linha.substring(77, 92),
      'Pos 92-107 (valor liquido)': linha.substring(92, 107),
      'Pos 107-122 (outras despesas)': linha.substring(107, 122),
      'Pos 122-137 (OUTROS CREDITOS)': linha.substring(122, 137),
      'Pos 137-145 (data ocorrencia)': linha.substring(137, 145),
      'Pos 145-153 (DATA CREDITO)': linha.substring(145, 153),
      'Pos 153-157 (cod ocor pag)': linha.substring(153, 157),
      'Pos 157-165 (data ocor pag)': linha.substring(157, 165),
      'Pos 165-180 (valor ocor pag)': linha.substring(165, 180),
      'Pos 180-210 (compl)': linha.substring(180, 210),
      'Pos 210-213 (banco corresp)': linha.substring(210, 213),
      'Pos 213-233 (nosso banco corresp)': linha.substring(213, 233),
      'Pos 233-240 (filler2)': linha.substring(233, 240),
    };
    console.log('[SEGMENTO U DEBUG] Extracoes:', debug);

    return {
      codigoBanco: linha.substring(0, 3), // Pos 1-3
      loteServico: linha.substring(3, 7), // Pos 4-7
      tipoRegistro: linha.charAt(7), // Pos 8
      numeroSequencialRegistro: linha.substring(8, 13), // Pos 9-13
      codigoSegmento: linha.charAt(13), // Pos 14
      filler1: linha.charAt(14), // Pos 15
      codigoMovimentoRetorno: linha.substring(15, 17), // Pos 16-17
      valorJurosMultaEncargos: linha.substring(17, 32), // Pos 18-32 (13 bytes com 2 decimais)
      valorDesconto: linha.substring(32, 47), // Pos 33-47 (13 bytes com 2 decimais)
      valorAbatimento: linha.substring(47, 62), // Pos 48-62 (13 bytes com 2 decimais)
      valorIOF: linha.substring(62, 77), // Pos 63-77 (13 bytes com 2 decimais)
      valorPago: linha.substring(77, 92), // Pos 78-92 (13 bytes com 2 decimais)
      valorLiquido: linha.substring(92, 107), // Pos 93-107 (13 bytes com 2 decimais)
      outrasDespesas: linha.substring(107, 122), // Pos 108-122 (13 bytes com 2 decimais)
      outrosCreditos: linha.substring(122, 137), // Pos 123-137 (13 bytes com 2 decimais)
      dataOcorrencia: linha.substring(137, 145), // Pos 138-145 (DDMMAAAA)
      dataCredito: linha.substring(145, 153), // Pos 146-153 (DDMMAAAA)
      codigoOcorrenciaPagador: linha.substring(153, 157).trim(), // Pos 154-157
      dataOcorrenciaPagador: linha.substring(157, 165), // Pos 158-165
      valorOcorrenciaPagador: linha.substring(165, 180), // Pos 166-180 (13 bytes com 2 decimais)
      complementoOcorrencia: linha.substring(180, 210).trim(), // Pos 181-210
      codigoBancoCorrespondente: linha.substring(210, 213), // Pos 211-213
      nossoNumeroBancoCorrespondente: linha.substring(213, 233).trim(), // Pos 214-233
      filler2: linha.substring(233, 240), // Pos 234-240
    };
  }

  /**
   * Combina informações dos segmentos T e U em um único detalhe
   */
  private combinarDetalhes(segmentoT: SegmentoT, segmentoU: SegmentoU | null): DetalheProcessamento {
    // Determinar status baseado no código de movimento retorno
    // O status é determinado pelo Segmento T, não pelo Segmento U (que é opcional)
    const codigoMovimento = segmentoT.codigoMovimentoRetorno;
    let status: 'liquidado' | 'rejeitado' | 'baixado' | 'confirmado' | 'em_ser' | 'em_carteira' | 'apos_baixa' = 'rejeitado';
    
    // Códigos conforme layout oficial do Sicoob
    // Referência: ESPECIFICACOES_RETORNO_CNAB_SICOOB.md
    switch (codigoMovimento) {
      case '02': // Entrada Confirmada
        status = 'confirmado';
        break;
      case '03': // Entrada Rejeitada
        status = 'rejeitado';
        break;
      case '06': // Liquidação
        status = 'liquidado';
        break;
      case '09': // Baixa
        status = 'baixado';
        break;
      case '11': // Títulos em Carteira (Em Ser)
        status = 'em_carteira';
        break;
      case '17': // Liquidação Após Baixa ou Liquidação Título Não Registrado
        status = 'apos_baixa';
        break;
      case '25': // Protestado e Baixado
        status = 'baixado';
        break;
      default:
        status = 'rejeitado';
    }

    // Processar valores do Segmento U se disponível
    // NOTA: Segmento U é opcional - quando não presente, usamos valores do Segmento T como fallback
    let dataPagamento: string | undefined;
    let valorPago: number | undefined;
    let valorLiquido: number | undefined;
    let valorJurosMulta: number | undefined;
    let valorDesconto: number | undefined;
    let valorAbatimento: number | undefined;
    let valorIOF: number | undefined;
    let outrasDespesas: number | undefined;
    let outrosCreditos: number | undefined;

    if (segmentoU) {
      valorPago = this.parseValor(segmentoU.valorPago);
      valorLiquido = this.parseValor(segmentoU.valorLiquido);
      valorJurosMulta = this.parseValor(segmentoU.valorJurosMultaEncargos);
      valorDesconto = this.parseValor(segmentoU.valorDesconto);
      valorAbatimento = this.parseValor(segmentoU.valorAbatimento);
      valorIOF = this.parseValor(segmentoU.valorIOF);
      outrasDespesas = this.parseValor(segmentoU.outrasDespesas);
      outrosCreditos = this.parseValor(segmentoU.outrosCreditos);
      dataPagamento = segmentoU.dataCredito !== '00000000' ? this.formatarData(segmentoU.dataCredito) : undefined;
    } else {
      // Quando não há Segmento U, usar valor do título como fallback para boletos liquidados
      // Isso permite atualizar boletos mesmo sem informações detalhadas de pagamento
      if (status === 'liquidado') {
        // Para liquidação, usar valor do título como valor pago aproximado
        const valorTitulo = this.parseValor(segmentoT.valorTitulo);
        if (valorTitulo > 0) {
          valorPago = valorTitulo;
          valorLiquido = valorTitulo;
        }
      }
    }

    // Normalizar nosso número conforme layout CNAB 240 Sicoob Retorno
    // Formato no retorno: NumTitulo(10) + Parcela(2) + Modalidade(2) + TipoForm(1) + Branco(5) = 20 chars
    // Exemplo: "0000000061010140   " -> Extrair "0000000061" -> Normalizar para "00000061"
    // 
    // Passo 1: Extrair apenas dígitos do campo completo
    let nossoNumeroNormalizado = segmentoT.nossoNumero.replace(/\D/g, ''); // Remove tudo que não é dígito
    
    // Passo 2: Se tiver 10+ dígitos (estrutura completa), pegar apenas os primeiros 10 (NumTitulo)
    // Isso garante que extraímos corretamente a parte do número do título da estrutura CNAB
    if (nossoNumeroNormalizado.length > 10) {
      nossoNumeroNormalizado = nossoNumeroNormalizado.substring(0, 10);
    } else if (nossoNumeroNormalizado.length < 10) {
      // Se tiver menos de 10, preencher com zeros à esquerda até 10
      nossoNumeroNormalizado = nossoNumeroNormalizado.padStart(10, '0');
    }
    
    // Passo 3: Normalizar para 8 dígitos (remover zeros à esquerda desnecessários, manter mínimo 8)
    // "0000000061" -> remove zeros -> "61" -> padStart(8) -> "00000061" ✅
    const numeroSemZeros = nossoNumeroNormalizado.replace(/^0+/, '') || '0'; // Remove zeros à esquerda
    const nossoNumeroFinal = numeroSemZeros.padStart(8, '0'); // Garante 8 dígitos

    return {
      nossoNumero: nossoNumeroFinal,
      numeroDocumento: segmentoT.numeroDocumento,
      dataPagamento,
      valorPago,
      valorLiquido,
      valorJurosMulta,
      valorDesconto,
      valorAbatimento,
      valorIOF,
      outrasDespesas,
      outrosCreditos,
      status,
      motivoRejeicao: segmentoT.motivoOcorrencia || undefined,
      codigoOcorrencia: codigoMovimento,
      dataVencimento: this.formatarData(segmentoT.dataVencimento),
      valorTitulo: this.parseValor(segmentoT.valorTitulo),
      nomePagador: segmentoT.nomePagador,
      tipoInscricaoPagador: segmentoT.tipoInscricaoPagador,
      numeroInscricaoPagador: segmentoT.numeroInscricaoPagador,
      dataOcorrencia: segmentoU ? this.formatarData(segmentoU.dataOcorrencia) : undefined,
    };
  }

  /**
   * Converte valor monetário de string (centavos) para número
   */
  private parseValor(valorStr: string): number {
    const valor = parseInt(valorStr.trim() || '0', 10);
    return valor / 100;
  }

  /**
   * Formata data de DDMMAAAA para YYYY-MM-DD
   */
  private formatarData(dataStr: string): string {
    if (!dataStr || dataStr.length !== 8 || dataStr === '00000000') {
      return new Date().toISOString().split('T')[0];
    }

    const dia = dataStr.substring(0, 2);
    const mes = dataStr.substring(2, 4);
    const ano = dataStr.substring(4, 8);

    return `${ano}-${mes}-${dia}`;
  }

  /**
   * Considera inválidos campos vazios ou preenchidos apenas com zeros.
   */
  private extrairNumeroRetornoValido(valor?: string): string | null {
    const valorLimpo = (valor || '').trim();
    if (!valorLimpo || /^0+$/.test(valorLimpo)) {
      return null;
    }
    return valorLimpo;
  }

  /**
   * Processa Trailer de Lote de Retorno - TODOS OS CAMPOS
   */
  private processarTrailerLote(linha: string): TrailerLoteRetorno {
    return {
      codigoBanco: linha.substring(0, 3), // Pos 1-3
      loteServico: linha.substring(3, 7), // Pos 4-7
      tipoRegistro: linha.charAt(7), // Pos 8
      filler1: linha.substring(8, 17), // Pos 9-17
      quantidadeRegistros: linha.substring(17, 23).trim(), // Pos 18-23
      quantidadeTitulosCobrancaSimples: linha.substring(23, 29).trim(), // Pos 24-29
      valorTotalTitulosCarteiraSimples: linha.substring(29, 46), // Pos 30-46 (15 bytes com 2 decimais)
      quantidadeTitulosCobrancaVinculada: linha.substring(46, 52).trim(), // Pos 47-52
      valorTotalTitulosCarteiraVinculada: linha.substring(52, 69), // Pos 53-69 (15 bytes com 2 decimais)
      quantidadeTitulosCobrancaCaucionada: linha.substring(69, 75).trim(), // Pos 70-75
      valorTotalTitulosCarteiraCaucionada: linha.substring(75, 92), // Pos 76-92 (15 bytes com 2 decimais)
      quantidadeTitulosCobrancaDescontada: linha.substring(92, 98).trim(), // Pos 93-98
      valorTotalTitulosCarteiraDescontada: linha.substring(98, 115), // Pos 99-115 (15 bytes com 2 decimais)
      numeroAvisoLancamento: linha.substring(115, 123).trim(), // Pos 116-123
      filler2: linha.substring(123, 240), // Pos 124-240
    };
  }

  /**
   * Processa Trailer de Arquivo de Retorno - TODOS OS CAMPOS
   */
  private processarTrailerArquivo(linha: string): TrailerArquivoRetorno {
    return {
      codigoBanco: linha.substring(0, 3), // Pos 1-3
      loteServico: linha.substring(3, 7), // Pos 4-7
      tipoRegistro: linha.charAt(7), // Pos 8
      filler1: linha.substring(8, 17), // Pos 9-17
      quantidadeLotes: linha.substring(17, 23).trim(), // Pos 18-23
      quantidadeRegistros: linha.substring(23, 29).trim(), // Pos 24-29
      quantidadeContasConcil: linha.substring(29, 35).trim(), // Pos 30-35
      filler2: linha.substring(35, 240), // Pos 36-240
    };
  }
}
