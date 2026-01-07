import { Injectable, NotFoundException, Inject } from '@nestjs/common';
import { DatabaseService } from '../../../database/database.service';
import { BoletosService } from '../../../boletos/boletos.service';
import { LoggerService } from '../../../common/logger/logger.service';
import { DetalheProcessamento } from '../processadores/base-processador.interface';

/**
 * Atualizador de boletos baseado em retorno CNAB
 */
@Injectable()
export class BoletoAtualizador {
  constructor(
    private readonly databaseService: DatabaseService,
    private readonly boletosService: BoletosService,
    @Inject(LoggerService)
    private readonly logger: LoggerService,
  ) {}

  /**
   * Atualiza boletos baseado nos detalhes do processamento
   * @param detalhes Lista de detalhes do processamento
   * @returns Quantidade de boletos atualizados
   */
  async atualizarBoletos(detalhes: DetalheProcessamento[]): Promise<{
    atualizados: number;
    naoEncontrados: number;
    erros: number;
  }> {
    const db = this.databaseService.getDb();
    let atualizados = 0;
    let naoEncontrados = 0;
    let erros = 0;

    for (const detalhe of detalhes) {
      try {
        // Buscar boleto pelo nosso número
        const boleto = db
          .prepare('SELECT id, status FROM boletos WHERE nosso_numero = ?')
          .get(detalhe.nossoNumero) as { id: number; status: string } | undefined;

        if (!boleto) {
          naoEncontrados++;
          continue;
        }

        // Atualizar boleto baseado no status
        if (detalhe.status === 'liquidado' && detalhe.dataPagamento && detalhe.valorPago) {
          db.prepare(
            `UPDATE boletos 
             SET status = ?, data_pagamento = ?, updated_at = CURRENT_TIMESTAMP 
             WHERE id = ?`,
          ).run('liquidado', detalhe.dataPagamento, boleto.id);
          atualizados++;
        } else if (detalhe.status === 'rejeitado') {
          // Atualizar observações com motivo da rejeição
          const observacoes = detalhe.motivoRejeicao
            ? `Rejeitado: ${detalhe.motivoRejeicao} (Código: ${detalhe.codigoOcorrencia})`
            : `Rejeitado (Código: ${detalhe.codigoOcorrencia})`;

          db.prepare(
            `UPDATE boletos 
             SET observacoes = ?, updated_at = CURRENT_TIMESTAMP 
             WHERE id = ?`,
          ).run(observacoes, boleto.id);
          atualizados++;
        } else if (detalhe.status === 'baixado') {
          db.prepare(
            `UPDATE boletos 
             SET status = 'cancelado', updated_at = CURRENT_TIMESTAMP 
             WHERE id = ?`,
          ).run(boleto.id);
          atualizados++;
        }
      } catch (error) {
        this.logger.error(
          `Erro ao atualizar boleto ${detalhe.nossoNumero}`,
          error instanceof Error ? error.stack : String(error),
          'BoletoAtualizador',
        );
        erros++;
      }
    }

    return { atualizados, naoEncontrados, erros };
  }
}

