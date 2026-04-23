import { Injectable, BadRequestException } from '@nestjs/common';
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
   * 
   * Conforme especificação do Sicoob:
   * - Número da Cooperativa: 4 dígitos
   * - Código do Cliente: 10 dígitos
   * - Nosso Número: 7 dígitos sequenciais
   * - DV: Calculado com constante 3197 e módulo 11
   * 
   * Formato final: NNNN-D (onde NNNN é o nosso número e D é o DV)
   * Para uso no código de barras: apenas os 8 dígitos (7 do número + 1 do DV)
   */
  gerarNossoNumero(sequencialNossoNumero: number, _contratoId: number, dadosEmpresa?: { codigoCooperativa?: string; codigoCliente?: string }): string {
    // Usar dados da empresa do banco, com fallback para .env
    // Se campo estiver vazio ou null, usa fallback do .env
    const cooperativa = ((dadosEmpresa?.codigoCooperativa && dadosEmpresa.codigoCooperativa.trim() !== '') 
      ? dadosEmpresa.codigoCooperativa 
      : this.configService.get<string>('SICOOB_COOPERATIVA', '0001')).padStart(4, '0');
    const codigoCliente = ((dadosEmpresa?.codigoCliente && dadosEmpresa.codigoCliente.trim() !== '') 
      ? dadosEmpresa.codigoCliente 
      : this.configService.get<string>('SICOOB_CODIGO_CLIENTE', '0000000001')).padStart(10, '0');
    
    // Gerar nosso número sequencial (7 dígitos)
    // O piso mínimo e a concorrência são controlados no serviço de remessa.
    const nossoNumeroSequencial = Math.max(1, sequencialNossoNumero).toString().padStart(7, '0').slice(0, 7);

    // Concatenar: Cooperativa (4) + Cliente (10) + Nosso Número (7) = 21 dígitos
    const sequencia = `${cooperativa}${codigoCliente}${nossoNumeroSequencial}`;

    // Calcular DV usando constante 3197 e módulo 11
    const digitoVerificador = this.calcularDigitoVerificadorNossoNumero(sequencia);

    // Retornar nosso número formatado: NNNNNNN-D (8 dígitos para código de barras)
    // Mas também retornar o formato completo para exibição: NNNNNNN-D
    return `${nossoNumeroSequencial}${digitoVerificador}`;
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
  calcularCodigoBarras(boleto: Boleto, dadosEmpresa?: { carteira?: string; codigoCooperativa?: string; modalidade?: string; codigoCliente?: string }): string {
    const codigoBanco = this.codigoBanco;
    const codigoMoeda = '9'; // Real
    const fatorVencimento = this.calcularFatorVencimento(boleto.data_vencimento);
    const valor = Math.round(boleto.valor_parcela * 100)
      .toString()
      .padStart(10, '0');

    // Campo livre Sicoob (25 dígitos) conforme especificação:
    // Posição 20 (1 dígito): Código da carteira
    // Posições 21-24 (4 dígitos): Código da agência/cooperativa
    // Posições 25-26 (2 dígitos): Código da modalidade
    // Posições 27-33 (7 dígitos): Código do associado/cliente
    // Posições 34-41 (8 dígitos): Nosso número do boleto (7 dígitos + 1 DV)
    // Posições 42-44 (3 dígitos): Número da parcela ("001" se parcela única)
    
    // IMPORTANTE: Nosso número deve já estar gerado (gerado no remessa.service.ts)
    // Não gerar automaticamente aqui
    if (!boleto.nosso_numero) {
      throw new BadRequestException(`Boleto ${boleto.id} não possui nosso número. O nosso número só é gerado quando o CNAB (remessa) é gerado.`);
    }
    
    const nossoNumero = boleto.nosso_numero
      .replace(/\D/g, '')
      .padStart(8, '0')
      .slice(0, 8); // 8 dígitos: 7 do nosso número + 1 do DV

    // Usar dados da empresa do banco, com fallback para .env
    // Se campo estiver vazio ou null, usa fallback do .env
    const carteira = ((dadosEmpresa?.carteira && dadosEmpresa.carteira.trim() !== '') 
      ? dadosEmpresa.carteira 
      : this.configService.get<string>('SICOOB_CARTEIRA', '1')).replace(/\D/g, '').slice(0, 1); // 1 dígito
    const cooperativa = ((dadosEmpresa?.codigoCooperativa && dadosEmpresa.codigoCooperativa.trim() !== '') 
      ? dadosEmpresa.codigoCooperativa 
      : this.configService.get<string>('SICOOB_COOPERATIVA', '0001')).padStart(4, '0').slice(0, 4);
    const modalidade = ((dadosEmpresa?.modalidade && dadosEmpresa.modalidade.trim() !== '') 
      ? dadosEmpresa.modalidade 
      : this.configService.get<string>('SICOOB_MODALIDADE', '01')).padStart(2, '0').slice(0, 2);
    
    // Para campo livre, usar apenas os últimos 7 dígitos do código do cliente
    const codigoClienteCompleto = ((dadosEmpresa?.codigoCliente && dadosEmpresa.codigoCliente.trim() !== '') 
      ? dadosEmpresa.codigoCliente 
      : this.configService.get<string>('SICOOB_CODIGO_CLIENTE', '0000000001')).padStart(10, '0');
    const codigoCliente = codigoClienteCompleto.slice(-7); // Últimos 7 dígitos para campo livre
    
    const numeroParcela = boleto.parcela ? boleto.parcela.toString().padStart(3, '0').slice(0, 3) : '001';

    // Montar campo livre: carteira(1) + cooperativa(4) + modalidade(2) + cliente(7) + nossoNumero(8) + parcela(3) = 25 dígitos
    const campoLivre = `${carteira}${cooperativa}${modalidade}${codigoCliente}${nossoNumero}${numeroParcela}`.slice(0, 25);

    // Montar código sem DV (43 dígitos)
    const codigoSemDV = `${codigoBanco}${codigoMoeda}${fatorVencimento}${valor}${campoLivre}`;

    // Calcular DV do código de barras (módulo 11)
    const digitoVerificador = this.calcularDigitoVerificadorCodigoBarras(codigoSemDV);

    // Inserir DV na posição 5 (após código do banco e moeda)
    return `${codigoSemDV.slice(0, 4)}${digitoVerificador}${codigoSemDV.slice(4)}`;
  }

  /**
   * Calcula linha digitável no padrão Sicoob conforme especificação
   * 
   * Formato: AAABC.DDDDE FFGGG.GGGGHI HHHHH.HHJJJK L MMMMNNNNNNNNNNNN
   * 
   * Campo 1 (AAABC.DDDDE) - 9 dígitos + DV:
   *   A = Código do Sicoob (756) - posições 1-3 do código de barras
   *   B = Código da moeda (9) - posição 4 do código de barras
   *   C = Código da carteira - posição 20 do campo livre (1 dígito)
   *   D = Código da agência/cooperativa - posições 21-24 do campo livre (4 dígitos)
   *   E = DV do Campo 1 (módulo 10)
   * 
   * Campo 2 (FFGGG.GGGGHI) - 12 dígitos + DV:
   *   F = Código da modalidade - posições 25-26 do campo livre (2 dígitos)
   *   G = Código do beneficiário/cliente - posições 27-33 do campo livre (7 dígitos)
   *   H = Primeiros dígitos do nosso número - posições 34-36 do campo livre (3 dígitos)
   *   I = DV do Campo 2 (módulo 10)
   * 
   * Campo 3 (HHHHH.HHJJJK) - 8 dígitos + DV:
   *   H = Resto do nosso número - posições 37-41 do campo livre (5 dígitos)
   *   J = Número da parcela - posições 42-44 do campo livre (3 dígitos)
   *   K = DV do Campo 3 (módulo 10)
   * 
   * Campo 4 (L):
   *   L = DV do código de barras (posição 5)
   * 
   * Campo 5 (MMMMNNNNNNNNNNNN):
   *   M = Fator de vencimento - posições 6-9 (4 dígitos)
   *   N = Valor do documento - posições 10-19 (10 dígitos)
   */
  calcularLinhaDigitavel(codigoBarras: string): string {
    // Remover DV do código de barras para cálculo (posição 5, índice 4)
    // codigoBarras tem 44 dígitos (índices 0-43)
    // Após remover DV: 0-3 (banco) + 5-43 (fator+valor+campo livre) = 43 dígitos (índices 0-42)
    const codigoSemDV = codigoBarras.slice(0, 4) + codigoBarras.slice(5);
    // Campo livre: no código original estava nas posições 19-43 (25 dígitos)
    // Após remover DV, está nos índices 18-42 (25 dígitos)
    const campoLivre = codigoSemDV.slice(18, 43); // 25 dígitos (índices 18-42)

    // Campo 1: Banco(3) + Moeda(1) + Carteira(1) + Cooperativa(4) = 9 dígitos
    // Banco+Moeda = posições 1-4, Carteira+Cooperativa = posições 20-24 do campo livre
    const campo1 = `${codigoSemDV.slice(0, 4)}${campoLivre.slice(0, 5)}`;
    const dv1 = this.calcularDigitoVerificadorLinhaDigitavel(campo1);

    // Campo 2: Modalidade(2) + Cliente(7) + Início Nosso Número(3) = 12 dígitos
    // Posições 25-36 do campo livre (modalidade + cliente + início nosso número)
    const campo2 = campoLivre.slice(5, 17);
    const dv2 = this.calcularDigitoVerificadorLinhaDigitavel(campo2);

    // Campo 3: Resto Nosso Número(5) + Parcela(3) = 8 dígitos
    // Posições 37-44 do campo livre (resto nosso número + parcela)
    const campo3 = campoLivre.slice(17, 25);
    const dv3 = this.calcularDigitoVerificadorLinhaDigitavel(campo3);

    // Campo 4: DV do código de barras (posição 5)
    const campo4 = codigoBarras[4];

    // Campo 5: Fator vencimento (6-9) + Valor (10-19)
    const campo5 = codigoSemDV.slice(5, 19);

    // Formatar linha digitável
    // Campo 1: 5 dígitos + ponto + 4 dígitos + DV = AAABC.DDDDE
    const linha1 = `${campo1.slice(0, 5)}.${campo1.slice(5)}${dv1}`;
    // Campo 2: 5 dígitos + ponto + 7 dígitos + DV = FFGGG.GGGGHI
    const linha2 = `${campo2.slice(0, 5)}.${campo2.slice(5)}${dv2}`;
    // Campo 3: 5 dígitos + ponto + 3 dígitos + DV = HHHHH.HHJJJK
    const linha3 = `${campo3.slice(0, 5)}.${campo3.slice(5)}${dv3}`;
    // Campo 4 e 5: L MMMMNNNNNNNNNNNN
    const linha4 = `${campo4} ${campo5}`;

    return `${linha1} ${linha2} ${linha3} ${linha4}`;
  }

  /**
   * Valida se o nosso número está no formato correto do Sicoob
   * 
   * Formato esperado: 8 dígitos (7 do nosso número + 1 do DV)
   * Para validação completa, precisaria da cooperativa e código do cliente
   */
  validarNossoNumero(nossoNumero: string): boolean {
    // Remover formatação
    const numero = nossoNumero.replace(/\D/g, '');

    // Deve ter 8 dígitos (7 do número + 1 do DV)
    if (numero.length !== 8) {
      return false;
    }

    // Validar formato básico (pode ser expandido para validação completa com cooperativa/cliente)
    // Por enquanto, apenas valida que tem 8 dígitos
    return /^\d{8}$/.test(numero);
  }

  /**
   * Calcula fator de vencimento conforme especificação Sicoob
   * 
   * Data base antiga: 03/07/2000
   * Nova data base (a partir de 22/02/2025): 22/02/2025
   * Fórmula: (data vencimento - data base) + 1000
   * 
   * Se não houver data de vencimento, retorna "0000"
   */
  private calcularFatorVencimento(dataVencimento: string): string {
    if (!dataVencimento) {
      return '0000';
    }

    const dataVenc = new Date(dataVencimento);
    
    // Verificar se a data é >= 22/02/2025 (nova data base)
    const novaDataBase = new Date('2025-02-22');
    const dataBase = dataVenc >= novaDataBase ? novaDataBase : new Date('2000-07-03');
    
    // Calcular diferença em dias
    const dias = Math.floor(
      (dataVenc.getTime() - dataBase.getTime()) / (1000 * 60 * 60 * 24),
    );
    
    // Adicionar 1000 conforme especificação
    const fator = dias + 1000;
    
    return fator.toString().padStart(4, '0');
  }

  /**
   * Calcula dígito verificador do nosso número conforme especificação Sicoob
   * 
   * Usa constante 3197 repetida e módulo 11
   * Sequência: Cooperativa(4) + Cliente(10) + Nosso Número(7) = 21 dígitos
   * Constante: 3197 (repetida de trás para frente)
   * 
   * IMPORTANTE: A constante é aplicada de trás para frente na sequência
   * Isso significa que iteramos a sequência do último dígito para o primeiro,
   * e a constante "3197" é aplicada ciclicamente começando do último dígito da constante
   * 
   * Exemplo:
   * Sequência: 000100000000190000021 (21 dígitos)
   * Índice:    210987654321098765432 (iterando de trás para frente)
   * Constante: 319731973197319731973 (aplicada de trás para frente)
   * 
   * Se resto for 0 ou 1, DV = 0
   * Caso contrário, DV = 11 - resto
   */
  private calcularDigitoVerificadorNossoNumero(sequencia: string): string {
    const constante = '3197';
    let soma = 0;

    // Alinhar constante com a sequência, repetindo de trás para frente
    // Iteramos a sequência do último dígito para o primeiro
    // A constante "3197" é aplicada ciclicamente, começando do último dígito (7)
    for (let i = sequencia.length - 1; i >= 0; i--) {
      const digito = parseInt(sequencia[i], 10);
      const posicaoConstante = (sequencia.length - 1 - i) % constante.length;
      const multiplicador = parseInt(constante[constante.length - 1 - posicaoConstante], 10);
      
      soma += digito * multiplicador;
    }

    const resto = soma % 11;
    
    // Se resto for 0 ou 1, DV = 0
    if (resto === 0 || resto === 1) {
      return '0';
    }

    return (11 - resto).toString();
  }

  /**
   * Calcula dígito verificador usando módulo 11 (padrão bancário genérico)
   * Usado para outros cálculos que não sejam nosso número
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
   * Calcula DV do código de barras conforme especificação Sicoob (módulo 11)
   * 
   * - Índices de multiplicação: pesos de 2 a 9, da direita para esquerda
   * - Excluir a posição do dígito verificador (posição 5)
   * - Se resultado for 0, 1 ou > 9, usar 1
   * - Caso contrário, usar 11 - resto
   */
  private calcularDigitoVerificadorCodigoBarras(codigo: string): string {
    // Multiplicadores de 2 a 9, começando da direita
    const multiplicadores = [2, 3, 4, 5, 6, 7, 8, 9];
    let soma = 0;
    let multiplicadorIndex = 0;

    // Percorrer de trás para frente (excluindo posição 5 que será o DV)
    // O código recebido não tem o DV ainda, então percorremos tudo
    for (let i = codigo.length - 1; i >= 0; i--) {
      const digito = parseInt(codigo[i], 10);
      const multiplicador = multiplicadores[multiplicadorIndex % multiplicadores.length];
      soma += digito * multiplicador;
      multiplicadorIndex++;
    }

    const resto = soma % 11;
    let digitoVerificador = 11 - resto;

    // Se resultado for 0, 1 ou > 9, usar 1
    if (digitoVerificador === 0 || digitoVerificador === 1 || digitoVerificador > 9) {
      digitoVerificador = 1;
    }

    return digitoVerificador.toString();
  }

  /**
   * Calcula DV para linha digitável (módulo 10) conforme especificação Sicoob
   * 
   * Regras:
   * a) Os multiplicadores começam com o número 2, sempre pela direita, alternando-se 1 e 2
   * b) Multiplicar cada algarismo pelo seu respectivo peso
   * c) Se resultado > 9, somar os dígitos até reduzir a um único algarismo
   * d) Subtrair o total da dezena imediatamente superior
   * e) O resultado será o dígito verificador
   */
  private calcularDigitoVerificadorLinhaDigitavel(campo: string): string {
    let soma = 0;
    let multiplicador = 2; // Começa com 2 pela direita

    // Percorrer de trás para frente (da direita para esquerda)
    for (let i = campo.length - 1; i >= 0; i--) {
      const digito = parseInt(campo[i], 10);
      let produto = digito * multiplicador;

      // Se produto > 9, somar os dígitos até reduzir a um único algarismo
      while (produto > 9) {
        produto = Math.floor(produto / 10) + (produto % 10);
      }

      soma += produto;
      
      // Alternar multiplicador: 2 -> 1 -> 2 -> 1...
      multiplicador = multiplicador === 2 ? 1 : 2;
    }

    // Subtrair o total da dezena imediatamente superior
    const dezenaSuperior = Math.ceil(soma / 10) * 10;
    const digitoVerificador = dezenaSuperior - soma;

    return digitoVerificador.toString();
  }
}

