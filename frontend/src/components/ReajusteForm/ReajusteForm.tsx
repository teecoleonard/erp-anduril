import { useState } from 'react';
import { Contrato } from '../../types';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { calcularValorAnterior, calcularValorReajustado } from '../../utils/reajuste';
import './ReajusteForm.css';

interface ReajusteFormProps {
  contrato: Contrato;
  isLoading: boolean;
  onSubmit: (indice: number) => void;
  onCancel: () => void;
}

const formatNumero = (valor: number, casas = 2) =>
  new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: casas }).format(valor);

const Calculo = ({ valor, indice }: { valor: number; indice: number }) => (
  <div className="reajuste-calculo">
    <span className="reajuste-calculo-titulo">Cálculo</span>
    <span>
      {formatCurrency(valor)} × (1 + {formatNumero(indice, 4)} ÷ 100)
    </span>
    <span>
      {formatCurrency(valor)} × {formatNumero(1 + indice / 100, 6)} = {formatNumero(valor * (1 + indice / 100), 6)}
    </span>
    <span>
      Arredondado: <strong>{formatCurrency(calcularValorReajustado(valor, indice))}</strong>
    </span>
  </div>
);

export const ReajusteForm = ({ contrato, isLoading, onSubmit, onCancel }: ReajusteFormProps) => {
  // Texto, e não número, para o campo começar vazio (0,00) a cada abertura
  const [indiceTexto, setIndiceTexto] = useState('');
  const indice = Number(indiceTexto) || 0;

  const valorAtual = contrato.valor_parcela;
  const novoValor = calcularValorReajustado(valorAtual, indice);

  const ultimoIndice = contrato.indice_de_reajuste;
  const temReajuste = !!contrato.data_do_ultimo_reajuste && ultimoIndice !== undefined && ultimoIndice !== null;
  const valorAntigo = temReajuste ? calcularValorAnterior(valorAtual, ultimoIndice) : valorAtual;

  return (
    <div className="reajuste-form">
      <p className="reajuste-contrato">
        Contrato <strong>{contrato.numero_contrato}</strong>
        {contrato.cliente_nome && <> · {contrato.cliente_nome}</>}
      </p>

      <section className="reajuste-secao" data-testid="reajuste-ultimo">
        <h3>Último reajuste</h3>
        {temReajuste ? (
          <>
            <dl className="reajuste-dados">
              <div>
                <dt>Data quando foi feito</dt>
                <dd>{formatDate(contrato.data_do_ultimo_reajuste)}</dd>
              </div>
              <div>
                <dt>Valor reajustado</dt>
                <dd className="reajuste-destaque">{formatCurrency(valorAtual)}</dd>
              </div>
              <div>
                <dt>Valor antigo</dt>
                <dd>{formatCurrency(valorAntigo)}</dd>
              </div>
              <div>
                <dt>Reajuste</dt>
                <dd>
                  {formatNumero(ultimoIndice, 4)}% (+{formatCurrency(valorAtual - valorAntigo)})
                </dd>
              </div>
              <div>
                <dt>Saldo devedor atual</dt>
                <dd>{formatCurrency(contrato.saldo_devedor)}</dd>
              </div>
            </dl>
            <Calculo valor={valorAntigo} indice={ultimoIndice} />
          </>
        ) : (
          <>
            <p className="reajuste-vazio">Este contrato ainda não foi reajustado.</p>
            <dl className="reajuste-dados">
              <div>
                <dt>Valor atual da parcela</dt>
                <dd>{formatCurrency(valorAtual)}</dd>
              </div>
              <div>
                <dt>Saldo devedor atual</dt>
                <dd>{formatCurrency(contrato.saldo_devedor)}</dd>
              </div>
            </dl>
          </>
        )}
      </section>

      <section className="reajuste-secao">
        <h3>Novo reajuste</h3>
        <label htmlFor="reajuste-indice">Índice de Reajuste (%)</label>
        <input
          id="reajuste-indice"
          type="number"
          min="0"
          step="0.01"
          value={indiceTexto}
          onChange={(e) => setIndiceTexto(e.target.value)}
          placeholder="0,00"
          autoFocus
        />

        {indice > 0 && (
          <div data-testid="reajuste-previa">
            <dl className="reajuste-dados">
              <div>
                <dt>Valor atual da parcela</dt>
                <dd>{formatCurrency(valorAtual)}</dd>
              </div>
              <div>
                <dt>Aumento por parcela</dt>
                <dd>+{formatCurrency(novoValor - valorAtual)}</dd>
              </div>
              <div>
                <dt>Novo valor da parcela</dt>
                <dd className="reajuste-destaque">{formatCurrency(novoValor)}</dd>
              </div>
            </dl>
            <Calculo valor={valorAtual} indice={indice} />
            <div className="reajuste-modal-info-box">
              <p>
                <strong>Informação:</strong> Boletos já criados NÃO serão alterados. Este reajuste afeta apenas os próximos boletos a serem gerados.
              </p>
            </div>
          </div>
        )}
      </section>

      <div className="reajuste-acoes">
        <button type="button" className="btn-secondary" onClick={onCancel} disabled={isLoading}>
          Cancelar
        </button>
        <button type="button" className="btn-reajustar" onClick={() => onSubmit(indice)} disabled={isLoading || indice <= 0}>
          {isLoading ? 'Aplicando...' : 'Aplicar Reajuste'}
        </button>
      </div>
    </div>
  );
};
