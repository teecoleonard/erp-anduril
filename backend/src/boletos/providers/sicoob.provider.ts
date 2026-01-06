import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { BancoProvider } from './banco-provider.interface';
import { Boleto } from '../boletos.service';

/**
 * Provedor bancário para Sicoob
 * Implementa o padrão de código de barras e linha digitável do Sicoob
 * 
 * NOTA: Este é o único provedor implementado no momento.
 * A estrutura permite adicionar outros bancos criando novas classes
 * que implementam a interface BancoProvider.
 * 
 * Para adicionar outro banco:
 * 1. Criar novo arquivo [banco].provider.ts
 * 2. Implementar interface BancoProvider
 * 3. Registrar no BancoProviderFactory
 */
@Injectable()
export class SicoobProvider implements BancoProvider {
  readonly codigoBanco = '756'; // Código do Sicoob
  readonly nomeBanco = 'Sicoob';

  constructor(private readonly configService: ConfigService) {}

  /**
   * Gera nosso número no padrão Sicoob
   * Formato: 17 dígitos (carteira + nosso número + DV)
   * Exemplo: 00012345678901234
   */
  gerarNossoNumero(boletoId: number, contratoId: number): string {
    // Carteira padrão (configurável via env, padrão: 01)
    const carteira = this.configService.get<string>('SICOOB_CARTEIRA', '01');

    // Sequencial baseado no ID do boleto e contrato
    // Garantir que temos 13 dígitos para o nosso número
    const sequencial = `${contratoId}${boletoId}`.padStart(13, '0').slice(0, 13);

    // Montar nosso número sem DV (15 dígitos: 2 da carteira + 13 do sequencial)
    const nossoNumeroSemDV = `${carteira.padStart(2, '0')}${sequencial}`.slice(0, 15);

    // Calcular dígito verificador (módulo 11)
    const digitoVerificador = this.calcularDigitoVerificador(nossoNumeroSemDV);

    // Retornar nosso número completo (17 dígitos)
    return `${nossoNumeroSemDV}${digitoVerificador}`.padStart(17, '0');
  }

  /**
   * Calcula código de barras no padrão Sicoob (CNAB 240)
   * Formato: 44 dígitos
   * Estrutura:
   * - Posições 01-03: Código do banco (756)
   * - Posição 04: Código da moeda (9 = Real)
   * - Posição 05: DV do código de barras (calculado)
   * - Posições 06-09: Fator de vencimento
   * - Posições 10-19: Valor do título (10 dígitos)
   * - Posições 20-44: Campo livre (25 dígitos)
   */
  calcularCodigoBarras(boleto: Boleto): string {
    const codigoBanco = this.codigoBanco;
    const codigoMoeda = '9'; // Real
    const fatorVencimento = this.calcularFatorVencimento(boleto.data_vencimento);
    const valor = Math.round(boleto.valor_parcela * 100)
      .toString()
      .padStart(10, '0');

    // Campo livre Sicoob (25 dígitos):
    // 20-22: Carteira (3 dígitos)
    // 23-35: Nosso número sem carteira (13 dígitos)
    // 36-44: Conta corrente (9 dígitos) - configurável via env
    const nossoNumero = (boleto.nosso_numero || this.gerarNossoNumero(boleto.id, boleto.contrato_id))
      .replace(/\D/g, '')
      .padStart(17, '0');

    const carteira = this.configService.get<string>('SICOOB_CARTEIRA', '01').padStart(3, '0');
    const nossoNumeroSemCarteira = nossoNumero.slice(2, 15).padStart(13, '0');
    const contaCorrente = this.configService.get<string>('SICOOB_CONTA_CORRENTE', '000000000')
      .replace(/\D/g, '')
      .padStart(9, '0')
      .slice(0, 9);

    const campoLivre = `${carteira}${nossoNumeroSemCarteira}${contaCorrente}`.slice(0, 25);

    // Montar código sem DV (43 dígitos)
    const codigoSemDV = `${codigoBanco}${codigoMoeda}${fatorVencimento}${valor}${campoLivre}`;

    // Calcular DV do código de barras (módulo 11)
    const digitoVerificador = this.calcularDigitoVerificadorCodigoBarras(codigoSemDV);

    // Inserir DV na posição 5 (após código do banco e moeda)
    return `${codigoSemDV.slice(0, 4)}${digitoVerificador}${codigoSemDV.slice(4)}`;
  }

  /**
   * Calcula linha digitável no padrão Sicoob
   * Formato: 00000.00000 00000.000000 00000.000000 0 00000000000000
   */
  calcularLinhaDigitavel(codigoBarras: string): string {
    // Remover DV do código de barras para cálculo (posição 5)
    const codigoSemDV = codigoBarras.slice(0, 4) + codigoBarras.slice(5);

    // Campo 1: Posições 1-3 (banco) + 4 (moeda) + 20-24 (campo livre)
    const campo1 = `${codigoSemDV.slice(0, 4)}${codigoSemDV.slice(19, 24)}`;
    const dv1 = this.calcularDigitoVerificadorLinhaDigitavel(campo1);

    // Campo 2: Posições 25-34 (campo livre)
    const campo2 = codigoSemDV.slice(24, 34);
    const dv2 = this.calcularDigitoVerificadorLinhaDigitavel(campo2);

    // Campo 3: Posições 35-44 (campo livre)
    const campo3 = codigoSemDV.slice(34, 44);
    const dv3 = this.calcularDigitoVerificadorLinhaDigitavel(campo3);

    // Campo 4: DV do código de barras (posição 5)
    const campo4 = codigoBarras[4];

    // Campo 5: Fator vencimento (6-9) + Valor (10-19)
    const campo5 = codigoSemDV.slice(5, 19);

    // Formatar linha digitável
    const linha1 = `${campo1.slice(0, 5)}.${campo1.slice(5)}${dv1}`;
    const linha2 = `${campo2.slice(0, 5)}.${campo2.slice(5)}${dv2}`;
    const linha3 = `${campo3.slice(0, 5)}.${campo3.slice(5)}${dv3}`;
    const linha4 = `${campo4} ${campo5}`;

    return `${linha1} ${linha2} ${linha3} ${linha4}`;
  }

  /**
   * Valida se o nosso número está no formato correto do Sicoob
   */
  validarNossoNumero(nossoNumero: string): boolean {
    // Remover formatação
    const numero = nossoNumero.replace(/\D/g, '');

    // Deve ter 17 dígitos
    if (numero.length !== 17) {
      return false;
    }

    // Validar DV
    const numeroSemDV = numero.slice(0, 16);
    const dvEsperado = this.calcularDigitoVerificador(numeroSemDV);

    return numero[16] === dvEsperado;
  }

  /**
   * Calcula fator de vencimento (dias desde 07/10/1997)
   */
  private calcularFatorVencimento(dataVencimento: string): string {
    const dataBase = new Date('1997-10-07');
    const dataVenc = new Date(dataVencimento);
    const dias = Math.floor(
      (dataVenc.getTime() - dataBase.getTime()) / (1000 * 60 * 60 * 24),
    );
    return dias.toString().padStart(4, '0');
  }

  /**
   * Calcula dígito verificador usando módulo 11 (padrão bancário)
   * Usado para nosso número
   */
  private calcularDigitoVerificador(codigo: string): string {
    const multiplicadores = [2, 3, 4, 5, 6, 7, 8, 9];
    let soma = 0;
    let multiplicadorIndex = 0;

    // Percorrer código de trás para frente
    for (let i = codigo.length - 1; i >= 0; i--) {
      const digito = parseInt(codigo[i], 10);
      soma += digito * multiplicadores[multiplicadorIndex % multiplicadores.length];
      multiplicadorIndex++;
    }

    const resto = soma % 11;
    const digitoVerificador = resto < 2 ? 0 : 11 - resto;

    return digitoVerificador.toString();
  }

  /**
   * Calcula DV do código de barras (módulo 11 com regras específicas)
   */
  private calcularDigitoVerificadorCodigoBarras(codigo: string): string {
    // Para código de barras, usar multiplicadores de 2 a 9 começando da direita
    const multiplicadores = [2, 3, 4, 5, 6, 7, 8, 9];
    let soma = 0;
    let multiplicadorIndex = 0;

    // Percorrer de trás para frente
    for (let i = codigo.length - 1; i >= 0; i--) {
      const digito = parseInt(codigo[i], 10);
      soma += digito * multiplicadores[multiplicadorIndex % multiplicadores.length];
      multiplicadorIndex++;
    }

    const resto = soma % 11;
    const digitoVerificador = resto <= 1 ? 0 : 11 - resto;

    return digitoVerificador.toString();
  }

  /**
   * Calcula DV para linha digitável (módulo 10)
   */
  private calcularDigitoVerificadorLinhaDigitavel(campo: string): string {
    let soma = 0;
    let multiplicador = 2;

    // Percorrer de trás para frente
    for (let i = campo.length - 1; i >= 0; i--) {
      let produto = parseInt(campo[i], 10) * multiplicador;

      // Se produto > 9, somar os dígitos
      if (produto > 9) {
        produto = Math.floor(produto / 10) + (produto % 10);
      }

      soma += produto;
      multiplicador = multiplicador === 2 ? 1 : 2;
    }

    const resto = soma % 10;
    const digitoVerificador = resto === 0 ? 0 : 10 - resto;

    return digitoVerificador.toString();
  }
}

