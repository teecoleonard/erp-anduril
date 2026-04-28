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
  async atualizarBoletos(detalhes: DetalheProcessamento[], gerenciarTransacao: boolean = true): Promise<{
    atualizados: number;
    naoEncontrados: number;
    erros: number;
  }> {
    console.log('[BOLETO ATUALIZADOR] Iniciando atualização de boletos', {
      totalDetalhes: detalhes.length,
      gerenciarTransacao,
    });

    const db = this.databaseService.getDb();
    let atualizados = 0;
    let naoEncontrados = 0;
    let erros = 0;

    for (const detalhe of detalhes) {
      console.log('[BOLETO ATUALIZADOR] Processando detalhe', {
        nossoNumero: detalhe.nossoNumero,
        status: detalhe.status,
      });
      try {
        // Normalizar nosso número para busca: remover caracteres não numéricos
        // O nosso número pode vir em diferentes formatos do retorno
        // O nosso número no banco está salvo como "NNNNNNN-D" (8 dígitos: 7 do número + 1 DV)
        // Exemplo: "00012345678" -> "12345678"
        const nossoNumeroBusca = detalhe.nossoNumero.replace(/\D/g, '');
        
        // Buscar informações completas do boleto incluindo contrato_id
        const boletoCompleto = db
          .prepare(`
            SELECT id, contrato_id, status, valor_pago, observacoes
            FROM boletos 
            WHERE REPLACE(REPLACE(nosso_numero, '-', ''), ' ', '') = ?
          `)
          .get(nossoNumeroBusca) as { id: number; contrato_id: number; status: string; valor_pago?: number | null; observacoes?: string | null } | undefined;

        if (!boletoCompleto) {
          console.log('[BOLETO ATUALIZADOR] Boleto não encontrado para nosso número:', nossoNumeroBusca);
          this.logger.warn(
            `Boleto não encontrado para nosso número: ${detalhe.nossoNumero} (normalizado: ${nossoNumeroBusca})`,
            'BoletoAtualizador',
          );
          naoEncontrados++;
          continue;
        }

        // Atualizar boleto baseado no status
        // NOTA: Segmento U é opcional - o status de liquidação é determinado pelo código de movimento retorno no Segmento T
        // Portanto, não exigimos valorPago para atualizar boletos liquidados
        if (detalhe.status === 'liquidado') {
          console.log('[BOLETO ATUALIZADOR] Atualizando boleto para LIQUIDADO', {
            boletoId: boletoCompleto.id,
            contratoId: boletoCompleto.contrato_id,
            nossoNumero: detalhe.nossoNumero,
          });
          // Atualizar com informações completas do pagamento
          const observacoes = this.gerarObservacoesLiquidacao(detalhe);
          
          // Usar valor líquido se disponível, senão valor pago, senão valor do título como fallback
          // NOTA: Usar ?? (nullish coalescing) ao invés de || para não tratar zero como falsy
          const valorRetorno = detalhe.valorLiquido ?? detalhe.valorPago ?? detalhe.valorTitulo ?? null;

          // Respeitar pagamento manual existente: se já houver um valor_pago manual (no banco) e for > 0,
          // mantemos esse valor e apenas registramos o retorno CNAB nas observações.
          const valorManualExistente = boletoCompleto.valor_pago ?? null;
          const valorParaSalvar = (valorManualExistente !== null && valorManualExistente !== undefined && valorManualExistente > 0)
            ? valorManualExistente
            : valorRetorno;

          // Construir observações combinando observações existentes, observações geradas e nota sobre valor do retorno/manual
          const observacoesGeradas = observacoes;
          const partesObservacao: string[] = [];
          if (boletoCompleto.observacoes && boletoCompleto.observacoes.trim() !== '') {
            partesObservacao.push(boletoCompleto.observacoes.trim());
          }
          if (observacoesGeradas && observacoesGeradas.trim() !== '') {
            partesObservacao.push(observacoesGeradas.trim());
          }
          if (valorRetorno !== null && valorRetorno !== undefined) {
            partesObservacao.push(`Retorno CNAB: R$ ${Number(valorRetorno).toFixed(2)}`);
          }
          if (valorManualExistente !== null && valorManualExistente !== undefined && valorManualExistente > 0) {
            partesObservacao.push(`Valor manual mantido: R$ ${Number(valorManualExistente).toFixed(2)}`);
          }

          const observacoesParaSalvar = partesObservacao.join(' | ');

          db.prepare(
            `UPDATE boletos 
             SET status = ?, 
                 data_pagamento = ?, 
                 valor_pago = ?,
                 observacoes = ?,
                 updated_at = CURRENT_TIMESTAMP 
             WHERE id = ?`,
          ).run(
            'liquidado',
            detalhe.dataPagamento ?? null, // dataPagamento pode ser undefined se não houver Segmento U
            valorParaSalvar,
            observacoesParaSalvar,
            boletoCompleto.id,
          );
          
          // ✅ NOVO: Sincronizar saldo_devedor do contrato após liquidar boleto
          this.sincronizarSaldoDevedor(boletoCompleto.contrato_id);
          
          atualizados++;
        } else if (detalhe.status === 'confirmado') {
          // Entrada confirmada - boleto aceito pelo banco
          const observacoes = `Confirmado pelo banco (Código: ${detalhe.codigoOcorrencia})`;
          db.prepare(
            `UPDATE boletos 
             SET observacoes = ?, updated_at = CURRENT_TIMESTAMP 
             WHERE id = ?`,
          ).run(observacoes, boletoCompleto.id);
          atualizados++;
        } else if (detalhe.status === 'em_carteira') {
          // Título em carteira (em ser)
          const observacoes = `Título em carteira - Em ser (Código: ${detalhe.codigoOcorrencia})`;
          db.prepare(
            `UPDATE boletos 
             SET observacoes = ?, updated_at = CURRENT_TIMESTAMP 
             WHERE id = ?`,
          ).run(observacoes, boletoCompleto.id);
          atualizados++;
        } else if (detalhe.status === 'apos_baixa') {
          // Liquidação após baixa
          const observacoes = `Liquidado após baixa (Código: ${detalhe.codigoOcorrencia})`;
          db.prepare(
            `UPDATE boletos 
             SET observacoes = ?, updated_at = CURRENT_TIMESTAMP 
             WHERE id = ?`,
          ).run(observacoes, boletoCompleto.id);
          atualizados++;
        } else if (detalhe.status === 'rejeitado') {
          // Atualizar observações com motivo da rejeição
          const observacoes = detalhe.motivoRejeicao
            ? `Rejeitado: ${detalhe.motivoRejeicao} (Código: ${detalhe.codigoOcorrencia})`
            : `Rejeitado (Código: ${detalhe.codigoOcorrencia})`;

          db.prepare(
            `UPDATE boletos 
             SET status = 'rejeitado',
                 observacoes = ?, 
                 updated_at = CURRENT_TIMESTAMP 
             WHERE id = ?`,
          ).run(observacoes, boletoCompleto.id);
          atualizados++;
        } else if (detalhe.status === 'baixado') {
          const observacoes = `Baixado pelo banco (Código: ${detalhe.codigoOcorrencia})`;
          db.prepare(
            `UPDATE boletos 
             SET status = 'cancelado', 
                 observacoes = ?,
                 updated_at = CURRENT_TIMESTAMP 
             WHERE id = ?`,
          ).run(observacoes, boletoCompleto.id);
          atualizados++;
        }
      } catch (error) {
        console.log('[BOLETO ATUALIZADOR] ERRO ao atualizar boleto', {
          nossoNumero: detalhe.nossoNumero,
          erro: error instanceof Error ? error.message : String(error),
        });
        this.logger.error(
          `Erro ao atualizar boleto ${detalhe.nossoNumero}`,
          error instanceof Error ? error.stack : String(error),
          'BoletoAtualizador',
        );
        erros++;
      }
    }

    console.log('[BOLETO ATUALIZADOR] Finalizando atualização de boletos', {
      atualizados,
      naoEncontrados,
      erros,
    });

    return { atualizados, naoEncontrados, erros };
  }

  /**
   * Gera observações detalhadas para liquidação
   */
  /**
   * Sincroniza o saldo_devedor do contrato baseado na soma dos boletos abertos
   * Deve ser chamada sempre que um boleto é liquidado ou seu status muda
   */
  private sincronizarSaldoDevedor(contratoId: number): void {
    const db = this.databaseService.getDb();
    
    // Somar todos os boletos com status 'aberto' (não liquidados, não cancelados)
    const resultado = db
      .prepare(
        `SELECT COALESCE(SUM(valor_parcela), 0) as soma 
         FROM boletos 
         WHERE contrato_id = ? AND status = 'aberto'`,
      )
      .get(contratoId) as { soma: number } | undefined;

    const somaBoletosAbertos = resultado?.soma ?? 0;
    const novoSaldoDevedor = Math.round(somaBoletosAbertos * 100) / 100;
    
    // Atualizar o saldo_devedor do contrato
    db.prepare(
      `UPDATE contratos 
       SET saldo_devedor = ?, updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
    ).run(novoSaldoDevedor, contratoId);
    
    console.log(`[BOLETO ATUALIZADOR] ✅ Saldo devedor sincronizado para contrato ${contratoId}: R$ ${novoSaldoDevedor} (${somaBoletosAbertos})`);
  }

  private gerarObservacoesLiquidacao(detalhe: DetalheProcessamento): string {
    const partes: string[] = [];
    
    if (detalhe.dataPagamento) {
      partes.push(`Liquidado em ${detalhe.dataPagamento}`);
    } else {
      partes.push('Liquidado (data não informada)');
    }
    
    // Usar valor líquido se disponível, senão valor pago, senão valor do título
    // NOTA: Usar ?? (nullish coalescing) ao invés de || para não tratar zero como falsy
    const valorPrincipal = detalhe.valorLiquido ?? detalhe.valorPago ?? detalhe.valorTitulo;
    if (valorPrincipal !== null && valorPrincipal !== undefined) {
      partes.push(`Valor: R$ ${valorPrincipal.toFixed(2)}`);
    }
    
    if (detalhe.valorPago && detalhe.valorPago !== valorPrincipal) {
      partes.push(`Valor Pago: R$ ${detalhe.valorPago.toFixed(2)}`);
    }
    
    if (detalhe.valorLiquido && detalhe.valorLiquido !== valorPrincipal) {
      partes.push(`Valor Líquido: R$ ${detalhe.valorLiquido.toFixed(2)}`);
    }
    
    if (detalhe.valorJurosMulta && detalhe.valorJurosMulta > 0) {
      partes.push(`Juros/Multa: R$ ${detalhe.valorJurosMulta.toFixed(2)}`);
    }
    
    if (detalhe.valorDesconto && detalhe.valorDesconto > 0) {
      partes.push(`Desconto: R$ ${detalhe.valorDesconto.toFixed(2)}`);
    }
    
    if (detalhe.valorAbatimento && detalhe.valorAbatimento > 0) {
      partes.push(`Abatimento: R$ ${detalhe.valorAbatimento.toFixed(2)}`);
    }
    
    if (detalhe.outrasDespesas && detalhe.outrasDespesas > 0) {
      partes.push(`Outras Despesas: R$ ${detalhe.outrasDespesas.toFixed(2)}`);
    }
    
    if (detalhe.outrosCreditos && detalhe.outrosCreditos > 0) {
      partes.push(`Outros Créditos: R$ ${detalhe.outrosCreditos.toFixed(2)}`);
    }
    
    if (detalhe.codigoOcorrencia) {
      partes.push(`(Código: ${detalhe.codigoOcorrencia})`);
    }
    
    return partes.join(' | ');
  }
}

