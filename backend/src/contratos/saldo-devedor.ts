import Database from 'better-sqlite3';

/**
 * Recalcula o saldo_devedor de um contrato: o que o cliente ainda tem a pagar.
 * - Parcela quitada (liquidado/baixado): não entra (juros/multa pagos não abatem o saldo)
 * - Boleto gerado e não quitado: valor do boleto menos o que já foi pago parcialmente
 * - Parcela sem boleto (ou só com boleto cancelado): valor_parcela atual do contrato,
 *   que já reflete os reajustes (parcela 1 usa primeira_parcela)
 */
export function calcularSaldoDevedor(db: Database.Database, contratoId: number): number {
  const contrato = db
    .prepare(`SELECT quantidade_parcelas, valor_parcela, primeira_parcela FROM contratos WHERE id = ?`)
    .get(contratoId) as { quantidade_parcelas: number; valor_parcela: number; primeira_parcela: number | null } | undefined;

  if (!contrato) {
    return 0;
  }

  const boletos = db
    .prepare(
      `SELECT parcela, valor_parcela, valor_pago, status FROM boletos
       WHERE contrato_id = ? AND status != 'cancelado'
       ORDER BY id`,
    )
    .all(contratoId) as { parcela: number; valor_parcela: number; valor_pago: number | null; status: string }[];

  // Uma entrada por parcela: quitada prevalece; senão o boleto mais recente
  const porParcela = new Map<number, { valor: number; quitada: boolean }>();
  for (const b of boletos) {
    if (porParcela.get(b.parcela)?.quitada) continue;
    const quitada = b.status === 'liquidado' || b.status === 'baixado';
    porParcela.set(b.parcela, { valor: Math.max(b.valor_parcela - (b.valor_pago ?? 0), 0), quitada });
  }

  let saldo = 0;
  for (let parcela = 1; parcela <= contrato.quantidade_parcelas; parcela++) {
    const boleto = porParcela.get(parcela);
    if (boleto) {
      if (!boleto.quitada) saldo += boleto.valor;
    } else {
      saldo += parcela === 1 ? (contrato.primeira_parcela ?? contrato.valor_parcela) : contrato.valor_parcela;
    }
  }

  return Math.round(saldo * 100) / 100;
}
