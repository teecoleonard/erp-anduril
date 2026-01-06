import { Injectable, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { BancoProvider } from './banco-provider.interface';
import { SicoobProvider } from './sicoob.provider';

/**
 * Enum com códigos dos bancos suportados
 * 
 * NOTA: Por enquanto, apenas o Sicoob (756) está implementado e em uso.
 * A estrutura está preparada para adicionar outros bancos no futuro.
 * Para adicionar um novo banco:
 * 1. Criar um novo provider implementando BancoProvider
 * 2. Adicionar o código aqui no enum
 * 3. Registrar o provider no construtor desta classe
 */
export enum BancoCodigo {
  SICOOB = '756',
  // Adicionar outros bancos aqui no futuro:
  // BANCO_DO_BRASIL = '001',
  // BRADESCO = '237',
  // ITAU = '341',
  // CAIXA = '104',
}

/**
 * Factory para criar instâncias de provedores bancários
 * Centraliza a criação e permite fácil extensão para novos bancos
 * 
 * NOTA: Por enquanto, apenas o Sicoob está registrado e em uso.
 * Para adicionar um novo banco no futuro:
 * 1. Criar o provider (ex: banco-do-brasil.provider.ts)
 * 2. Injetar no construtor
 * 3. Registrar no Map abaixo
 */
@Injectable()
export class BancoProviderFactory {
  private providers: Map<string, BancoProvider>;

  constructor(
    private readonly sicoobProvider: SicoobProvider,
    private readonly configService: ConfigService,
  ) {
    // Registrar todos os provedores disponíveis
    this.providers = new Map();
    this.providers.set(BancoCodigo.SICOOB, sicoobProvider);

    // ============================================
    // ADICIONAR NOVOS BANCOS AQUI NO FUTURO
    // ============================================
    // Exemplo:
    // this.providers.set(BancoCodigo.BANCO_DO_BRASIL, bancoDoBrasilProvider);
    // this.providers.set(BancoCodigo.BRADESCO, bradescoProvider);
  }

  /**
   * Obtém o provedor do banco configurado
   * Por padrão, usa Sicoob (756)
   * @param codigoBanco Código do banco (opcional, usa env se não fornecido)
   * @returns Instância do provedor bancário
   * @throws BadRequestException se o banco não for suportado
   */
  getProvider(codigoBanco?: string): BancoProvider {
    const codigo = codigoBanco || this.configService.get<string>('BANCO_CODIGO', BancoCodigo.SICOOB);

    const provider = this.providers.get(codigo);

    if (!provider) {
      const bancosDisponiveis = Array.from(this.providers.keys()).join(', ');
      throw new BadRequestException(
        `Provedor bancário não encontrado para o código: ${codigo}. Bancos disponíveis: ${bancosDisponiveis}`,
      );
    }

    return provider;
  }

  /**
   * Lista todos os bancos disponíveis
   * @returns Array com informações dos bancos suportados
   */
  listarBancosDisponiveis(): Array<{ codigo: string; nome: string }> {
    return Array.from(this.providers.entries()).map(([codigo, provider]) => ({
      codigo,
      nome: provider.nomeBanco,
    }));
  }
}

