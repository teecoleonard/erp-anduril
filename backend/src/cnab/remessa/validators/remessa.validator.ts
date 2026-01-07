import { BadRequestException } from '@nestjs/common';
import { Boleto } from '../../../boletos/boletos.service';

/**
 * Validador de remessa CNAB
 * Valida boletos antes de gerar remessa
 */
export class RemessaValidator {
  /**
   * Valida lista de boletos para remessa
   * @param boletos Lista de boletos a validar
   * @param codigoBancoEsperado Código do banco esperado
   * @throws BadRequestException se algum boleto for inválido
   */
  static validarBoletos(boletos: Boleto[], codigoBancoEsperado: string): void {
    if (!boletos || boletos.length === 0) {
      throw new BadRequestException('Lista de boletos não pode estar vazia');
    }

    for (const boleto of boletos) {
      // Validar status
      if (boleto.status !== 'aberto') {
        throw new BadRequestException(
          `Boleto ${boleto.id} não está com status 'aberto'. Status atual: ${boleto.status}`,
        );
      }

      // Validar nosso número
      if (!boleto.nosso_numero || boleto.nosso_numero.trim() === '') {
        throw new BadRequestException(
          `Boleto ${boleto.id} não possui nosso número gerado. Gere o código de barras antes de criar a remessa.`,
        );
      }

      // Validar código de barras
      if (!boleto.codigo_barras || boleto.codigo_barras.length !== 44) {
        throw new BadRequestException(
          `Boleto ${boleto.id} não possui código de barras válido. Gere o código de barras antes de criar a remessa.`,
        );
      }

      // Validar linha digitável
      if (!boleto.linha_digitavel || boleto.linha_digitavel.trim() === '') {
        throw new BadRequestException(
          `Boleto ${boleto.id} não possui linha digitável. Gere o código de barras antes de criar a remessa.`,
        );
      }

      // Validar valor
      if (!boleto.valor_parcela || boleto.valor_parcela <= 0) {
        throw new BadRequestException(
          `Boleto ${boleto.id} possui valor inválido: ${boleto.valor_parcela}`,
        );
      }

      // Validar data de vencimento
      if (!boleto.data_vencimento) {
        throw new BadRequestException(
          `Boleto ${boleto.id} não possui data de vencimento`,
        );
      }

      // Validar nosso número (verificar se começa com código do banco se necessário)
      // Por enquanto, apenas validamos que existe
      // Cada banco pode ter sua própria validação específica
    }

    // Validar que todos os boletos pertencem ao mesmo banco
    // (isso será verificado pelo nosso número ou código de barras)
    // Por enquanto, assumimos que todos são do mesmo banco se passaram na validação acima
  }

  /**
   * Valida que todos os boletos pertencem ao mesmo banco
   * @param boletos Lista de boletos
   * @param codigoBancoEsperado Código do banco esperado
   */
  static validarBancoUnico(boletos: Boleto[], codigoBancoEsperado: string): void {
    for (const boleto of boletos) {
      if (boleto.codigo_barras && boleto.codigo_barras.length >= 3) {
        const codigoBancoBoleto = boleto.codigo_barras.substring(0, 3);
        if (codigoBancoBoleto !== codigoBancoEsperado) {
          throw new BadRequestException(
            `Boleto ${boleto.id} pertence ao banco ${codigoBancoBoleto}, mas a remessa é para o banco ${codigoBancoEsperado}`,
          );
        }
      }
    }
  }
}

