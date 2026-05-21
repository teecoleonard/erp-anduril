import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useMemo, useState } from 'react';
import { FormField } from '../FormField/FormField';
import { contratoSchema, ContratoFormData } from '../../schemas/contrato.schema';
import { Contrato, CadastroContratual, Terreno } from '../../types';
import './ContratoForm.css';

interface ContratoFormProps {
  contrato?: Contrato;
  clientes: CadastroContratual[];
  terrenos: Terreno[];
  onSubmit: (data: ContratoFormData) => void | Promise<void>;
  onCancel: () => void;
  isLoading?: boolean;
  onHasChangesChange?: (hasChanges: boolean) => void; // Callback para notificar mudanças
}

export const ContratoForm = ({ contrato, clientes, terrenos, onSubmit, onCancel, isLoading, onHasChangesChange }: ContratoFormProps) => {
  // Estado para controlar se é pago à vista
  const [isPagoAVista, setIsPagoAVista] = useState(false);

  // Calcular valores padrão do formulário (usar useMemo para evitar recriação desnecessária)
  const defaultValues = useMemo<ContratoFormData>(() => {
    if (contrato) {
      return {
        numero_contrato: contrato.numero_contrato,
        cliente_id: contrato.cliente_id,
        terreno_id: contrato.terreno_id,
        valor_total: contrato.valor_total,
        valor_entrada: contrato.valor_entrada ?? undefined,
        quantidade_parcelas: contrato.quantidade_parcelas,

        taxa: contrato.taxa ?? undefined,
        corretor: contrato.corretor || '',
        data_assinatura: contrato.data_assinatura || '',
        mes_inicio_pagamento: contrato.mes_inicio_pagamento ?? undefined,
        ano_inicio_pagamento: contrato.ano_inicio_pagamento ?? undefined,
        indice_de_reajuste: contrato.indice_de_reajuste ?? undefined,
        data_do_ultimo_reajuste: contrato.data_do_ultimo_reajuste || '',
        primeira_parcela: contrato.primeira_parcela ?? undefined,
        contrato_especial: contrato.contrato_especial || false,
        status: contrato.status || 'ativo',
        dia_do_vencimento: contrato.dia_do_vencimento ?? 15, // Padrão: dia 15
        é_contrato_antigo: (contrato as any).é_contrato_antigo || false,
        data_vencimento: (contrato as any).data_vencimento || '',
      };
    }
    return {
      status: 'ativo',
      dia_do_vencimento: 15, // Padrão: dia 15
      é_contrato_antigo: false,
    } as ContratoFormData;
  }, [contrato]);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors, isDirty },
  } = useForm<ContratoFormData>({
    resolver: zodResolver(contratoSchema),
    defaultValues,
  });

  // Atualizar valores do formulário quando o contrato mudar (importante para edição)
  // Resetar quando o contrato mudar (objeto completo, não apenas ID) para garantir que dados atualizados sejam carregados
  useEffect(() => {
    reset(defaultValues, { keepDefaultValues: false });
  }, [defaultValues, reset]); // Resetar quando defaultValues mudar (que depende do contrato completo)

  // Notificar mudanças no formulário
  useEffect(() => {
    if (onHasChangesChange) {
      onHasChangesChange(isDirty);
    }
  }, [isDirty, onHasChangesChange]);

  const terrenoId = watch('terreno_id');
  const valorTotal = watch('valor_total');
  const valorEntrada = watch('valor_entrada');
  const quantidadeParcelas = watch('quantidade_parcelas');
  const primeiraParcela = watch('primeira_parcela');
  const dataAssinatura = watch('data_assinatura');
  const mesInicioPagamento = watch('mes_inicio_pagamento');
  const anoInicioPagamento = watch('ano_inicio_pagamento');
  const dataUltimoReajuste = watch('data_do_ultimo_reajuste');
  const diaDoVencimento = watch('dia_do_vencimento');
  const éContratoAntigo = watch('é_contrato_antigo');

  // Preencher valor_total automaticamente quando um terreno for selecionado
  // IMPORTANTE: Este efeito só deve rodar quando o terreno muda, não quando os valores do formulário mudam
  useEffect(() => {
    if (terrenoId && !contrato) {
      // Preenche automaticamente o valor_total com o preço do terreno quando um terreno é selecionado
      const terrenoSelecionado = terrenos.find((t) => t.id === terrenoId);
      if (terrenoSelecionado && terrenoSelecionado.preco) {
        // Sempre preencher o valor_total com o preço do terreno quando selecionar um terreno
        setValue('valor_total', terrenoSelecionado.preco, {
          shouldDirty: true,
        });
      }
    }
    // Removidas as dependências dos valores observados para evitar loop infinito e permitir edição livre
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [terrenoId, terrenos, setValue, contrato]);

  // ✅ NOVO: Calcular data_vencimento usando ciclo anual de 12 meses (sem timezone)
  const calcularDataVencimento = (
    dataAssinatura: string,
    dataUltimoReajuste?: string | null,
    mesInicioPagamento?: number | null,
    anoInicioPagamento?: number | null,
    diaDoVencimento?: number | null,
  ): string | null => {
    if (!dataAssinatura && (!mesInicioPagamento || !anoInicioPagamento)) return null;

    const [anoAssinatura, mesAssinatura, diaAssinatura] = dataAssinatura.split('-').map(Number);
    const ultimoReajuste = dataUltimoReajuste?.trim() || '';
    const temUltimoReajuste = Boolean(ultimoReajuste);
    const [anoBase, mes] = temUltimoReajuste
      ? ultimoReajuste.split('-').map(Number)
      : mesInicioPagamento && anoInicioPagamento
        ? [anoInicioPagamento, mesInicioPagamento]
        : [anoAssinatura, mesAssinatura];

    const mesesParaVencimento = temUltimoReajuste ? 12 : 11;
    const totalMeses = anoBase * 12 + (mes - 1) + mesesParaVencimento;
    const proximoAno = Math.floor(totalMeses / 12);
    const mesVencimento = (totalMeses % 12) + 1;
    const ultimoDiaDoMes = new Date(proximoAno, mesVencimento, 0).getDate();
    const dia = Math.min(diaDoVencimento || diaAssinatura, ultimoDiaDoMes);

    // Retornar no formato YYYY-MM-DD (sem usar objetos Date para evitar timezone)
    const mesFormatado = String(mesVencimento).padStart(2, '0');
    const diaFormatado = String(dia).padStart(2, '0');

    return `${proximoAno}-${mesFormatado}-${diaFormatado}`;
  };

  // ✅ NOVO: Formatar data sem conversão de timezone
  const formatarDataSemTimezone = (dateString: string): string => {
    if (!dateString) return '';
    const [ano, mes, dia] = dateString.split('-');
    return `${dia}/${mes}/${ano}`;
  };

  // ✅ NOVO: Data de vencimento calculada (para contratos novos)
  const dataVencimentoCalculada =
    éContratoAntigo === false && (dataAssinatura || (mesInicioPagamento && anoInicioPagamento))
      ? calcularDataVencimento(dataAssinatura || '', dataUltimoReajuste, mesInicioPagamento, anoInicioPagamento, diaDoVencimento)
      : null;

  // Calcular valores derivados em tempo real
  const saldoFinanciado = valorTotal ? Math.round((Number(valorTotal) - Number(valorEntrada || 0)) * 100) / 100 : null;

  const valorParcelaCalculado =
    saldoFinanciado !== null && quantidadeParcelas && quantidadeParcelas > 0 ? Math.round((saldoFinanciado / Number(quantidadeParcelas)) * 100) / 100 : null;

  // Atualizar primeira_parcela automaticamente com o valor calculado
  // O valor é atualizado sempre que o cálculo mudar, mas o usuário pode editar manualmente
  useEffect(() => {
    if (valorParcelaCalculado !== null && !isNaN(valorParcelaCalculado)) {
      // Sempre atualizar com o valor calculado (usuário pode editar depois)
      setValue('primeira_parcela', valorParcelaCalculado, {
        shouldDirty: false,
      });
    }
  }, [valorParcelaCalculado, setValue]);

  return (
    <form onSubmit={handleSubmit(onSubmit as any)} className="form-section" data-testid="contrato-form">
      <div className="form-row">
        <FormField label="Número do Contrato" error={errors.numero_contrato?.message} required>
          <input
            type="text"
            {...register('numero_contrato')}
            className={errors.numero_contrato ? 'error' : ''}
            disabled={!!contrato}
            placeholder="Ex: 2025-001"
            data-testid="contrato-numero-input"
          />
        </FormField>

        <FormField label="Cliente" error={errors.cliente_id?.message} required>
          <select
            {...register('cliente_id', { valueAsNumber: true })}
            className={errors.cliente_id ? 'error' : ''}
            disabled={!!contrato}
            data-testid="contrato-cliente-select"
          >
            <option value="">Selecione um cliente</option>
            {clientes.map((cliente) => (
              <option key={cliente.id} value={cliente.id}>
                {cliente.nome_completo} - {cliente.cpf_cnpj}
              </option>
            ))}
          </select>
        </FormField>
      </div>

      <div className="form-row single-column">
        <FormField label="Terreno" error={errors.terreno_id?.message} required>
          <select
            {...register('terreno_id', { valueAsNumber: true })}
            className={errors.terreno_id ? 'error' : ''}
            disabled={!!contrato}
            data-testid="contrato-terreno-select"
          >
            <option value="">Selecione um terreno</option>
            {terrenos
              .filter((t) => t.status === 'disponivel' || t.id === contrato?.terreno_id)
              .map((terreno) => (
                <option key={terreno.id} value={terreno.id}>
                  {terreno.matricula} {terreno.area ? `- ${terreno.area}m²` : ''} {terreno.lote ? `- Lote ${terreno.lote}` : ''}{' '}
                  {terreno.quadra ? `- Quadra ${terreno.quadra}` : ''}
                </option>
              ))}
          </select>
        </FormField>
      </div>

      {/* ✨ NOVO: Botão para marcar contrato como pago à vista */}
      {!contrato && (
        <div className="form-row single-column">
          <button
            type="button"
            onClick={() => {
              setIsPagoAVista(!isPagoAVista);
              if (!isPagoAVista) {
                // Marcar como pago à vista: desabilitar campos desnecessários
                setValue('pago_a_vista', true);
                setValue('quantidade_parcelas', 0);
                setValue('valor_entrada', undefined);
                setValue('dia_do_vencimento', 1);
                setValue('primeira_parcela', undefined);
              } else {
                // Desmarcar pago à vista
                setValue('pago_a_vista', false);
                setValue('quantidade_parcelas', 1);
                setValue('dia_do_vencimento', 15);
              }
            }}
            data-testid="contrato-pago-vista-toggle"
            style={{
              padding: '0.75rem',
              backgroundColor: isPagoAVista ? '#28a745' : '#e9ecef',
              color: isPagoAVista ? '#fff' : '#212529',
              border: isPagoAVista ? '1px solid #28a745' : '1px solid #dee2e6',
              borderRadius: '6px',
              cursor: 'pointer',
              fontWeight: 'bold',
              fontSize: '0.95rem',
              transition: 'all 0.2s ease',
            }}
          >
            {isPagoAVista ? '✓ Pago à Vista' : 'Marcar como Pago à Vista'}
          </button>
        </div>
      )}

      <div className="form-row">
        <FormField label="Valor Total (R$)" error={errors.valor_total?.message} required hint="Preencha sem ponto, apenas vírgula.">
          <input
            type="number"
            step="0.01"
            min="0.01"
            {...register('valor_total', { valueAsNumber: true })}
            className={errors.valor_total ? 'error' : ''}
            disabled={!!contrato}
          />
        </FormField>

        <FormField
          label="Valor Entrada (R$)"
          error={errors.valor_entrada?.message}
          hint={isPagoAVista ? 'Desabilitado para contratos pago à vista' : 'Preencha sem ponto, apenas vírgula.'}
        >
          <input type="number" step="0.01" min="0" {...register('valor_entrada', { valueAsNumber: true })} disabled={!!contrato || isPagoAVista} />
        </FormField>
      </div>

      <div className="form-row">
        <FormField
          label="Quantidade de Parcelas"
          error={errors.quantidade_parcelas?.message}
          required
          hint={isPagoAVista ? 'Desabilitado para contratos pago à vista' : undefined}
        >
          <input
            type="number"
            min="1"
            {...register('quantidade_parcelas', { valueAsNumber: true })}
            className={errors.quantidade_parcelas ? 'error' : ''}
            disabled={!!contrato || isPagoAVista}
          />
        </FormField>

        <FormField label="Taxa (%)" error={errors.taxa?.message}>
          <input
            type="number"
            step="0.01"
            min="0"
            {...register('taxa', {
              valueAsNumber: true,
              setValueAs: (v) => (v === '' || v === null || v === undefined ? undefined : Number(v)),
            })}
          />
        </FormField>
      </div>

      <div className="form-row">
        <FormField label="Data de Assinatura" error={errors.data_assinatura?.message}>
          <input type="date" {...register('data_assinatura')} disabled={!!contrato} />
        </FormField>

        <FormField label="Carência - Início dos Pagamentos" error={errors.mes_inicio_pagamento?.message || errors.ano_inicio_pagamento?.message}>
          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
            <input
              type="month"
              value={mesInicioPagamento && anoInicioPagamento ? `${anoInicioPagamento}-${String(mesInicioPagamento).padStart(2, '0')}` : ''}
              onChange={(event) => {
                if (!event.target.value) {
                  setValue('mes_inicio_pagamento', undefined, {
                    shouldDirty: true,
                  });
                  setValue('ano_inicio_pagamento', undefined, {
                    shouldDirty: true,
                  });
                  return;
                }

                const [ano, mes] = event.target.value.split('-').map(Number);
                setValue('mes_inicio_pagamento', mes, { shouldDirty: true });
                setValue('ano_inicio_pagamento', ano, { shouldDirty: true });
              }}
              disabled={!!contrato}
              data-testid="contrato-data-inicio-pagamento"
            />
            <button
              type="button"
              className="input-like-button"
              onClick={() => {
                if ((!watch('mes_inicio_pagamento') || !watch('ano_inicio_pagamento')) && watch('data_assinatura')) {
                  const [ano, mes] = watch('data_assinatura').split('-').map(Number);
                  setValue('mes_inicio_pagamento', mes, { shouldDirty: true });
                  setValue('ano_inicio_pagamento', ano, { shouldDirty: true });
                } else {
                  setValue('mes_inicio_pagamento', undefined, {
                    shouldDirty: true,
                  });
                  setValue('ano_inicio_pagamento', undefined, {
                    shouldDirty: true,
                  });
                }
              }}
            >
              {watch('mes_inicio_pagamento') && watch('ano_inicio_pagamento') ? 'Remover Carência' : 'Usar Carência (pré-definir início)'}
            </button>
          </div>
        </FormField>

        <FormField
          label="Dia do Vencimento"
          error={errors.dia_do_vencimento?.message}
          hint={isPagoAVista ? 'Desabilitado para contratos pago à vista' : 'Dia do mês (1-31) para vencimento anual do contrato'}
          required
        >
          <input
            type="number"
            min="1"
            max="31"
            {...register('dia_do_vencimento', { valueAsNumber: true })}
            placeholder="Ex: 15"
            disabled={isPagoAVista}
            data-testid="contrato-dia-vencimento-input"
          />
        </FormField>
      </div>

      <div className="form-row">
        <FormField
          label="Primeira Parcela (R$)"
          error={errors.primeira_parcela?.message}
          hint={
            isPagoAVista
              ? 'Desabilitado para contratos pago à vista'
              : valorParcelaCalculado !== null
                ? 'Valor calculado automaticamente. Você pode editar se necessário.'
                : 'Preencha sem ponto, apenas vírgula.'
          }
        >
          <input type="number" step="0.01" min="0" {...register('primeira_parcela', { valueAsNumber: true })} disabled={!!contrato || isPagoAVista} />
        </FormField>
      </div>

      {/* ✅ NOVO: Seção para contratos antigos/importados */}
      <div
        style={{
          marginTop: '1rem',
          padding: '1rem',
          backgroundColor: '#f8f9fa',
          borderRadius: '6px',
          border: '1px solid #dee2e6',
        }}
      >
        <label
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            gap: '10px',
            cursor: 'pointer',
            margin: 0,
          }}
        >
          <div>
            <span
              style={{
                fontSize: '0.85rem',
                color: '#212529',
                fontFamily: 'Roboto, sans-serif',
                fontWeight: '1000',
              }}
            >
              Contrato Antigo/Importado
            </span>
            <input
              type="checkbox"
              {...register('é_contrato_antigo')}
              style={{
                cursor: 'pointer',
                width: '18px',
                height: '18px',
                marginLeft: '10px',
              }}
            />
            <p
              style={{
                margin: '0.25rem 0 0 0',
                fontSize: '0.75rem',
                color: '#6c757d',
                fontFamily: 'Roboto, sans-serif',
              }}
            >
              Marcar se este é um contrato importado/existente
            </p>
          </div>
        </label>
      </div>

      {/* ✅ NOVO: Campo data_vencimento (apenas para contratos antigos) */}
      {éContratoAntigo === true && (
        <>
          <div className="form-row single-column">
            <FormField label="Data de Vencimento" error={errors.data_vencimento?.message} required hint="Data para vencimento deste contrato importado">
              <input type="date" {...register('data_vencimento')} />
            </FormField>
          </div>

          {/* ✅ NOVO: Preview da data sugerida para contratos antigos */}
          {dataAssinatura && (
            <div
              style={{
                marginTop: '1rem',
                padding: '1rem',
                backgroundColor: '#f0f5ff',
                borderRadius: '6px',
                border: '1px solid #b8daff',
                color: '#004085',
              }}
            >
              <p
                style={{
                  margin: '0 0 0.5rem 0',
                  fontSize: '0.85rem',
                  color: '#495057',
                }}
              >
                Data sugerida:{' '}
                <strong>
                  {formatarDataSemTimezone(calcularDataVencimento(dataAssinatura, null, mesInicioPagamento, anoInicioPagamento, diaDoVencimento) || '')}
                </strong>
              </p>
              <p
                style={{
                  margin: '0.5rem 0 0 0',
                  fontSize: '0.75rem',
                  color: '#6c757d',
                }}
              >
                O mês inicial conta como o primeiro mês do ciclo de 12 meses
              </p>
            </div>
          )}
        </>
      )}

      {/* ✅ NOVO: Preview da data_vencimento calculada (para contratos novos) */}
      {éContratoAntigo === false && dataVencimentoCalculada && (
        <div
          style={{
            marginTop: '1rem',
            padding: '1rem',
            backgroundColor: '#d4edda',
            borderRadius: '6px',
            border: '1px solid #c3e6cb',
            color: '#155724',
          }}
        >
          <p style={{ margin: 0, fontSize: '0.85rem', fontWeight: '500' }}>
            Data de Vencimento (Calculada): <strong>{formatarDataSemTimezone(dataVencimentoCalculada)}</strong>
          </p>
          <p
            style={{
              margin: '0.5rem 0 0 0',
              fontSize: '0.75rem',
              color: '#155724',
            }}
          >
            Será recalculada automaticamente a cada reajuste
          </p>
        </div>
      )}

      <div
        style={{
          marginTop: '1rem',
          padding: '1rem',
          backgroundColor: '#f8f9fa',
          borderRadius: '6px',
          border: '1px solid #dee2e6',
        }}
      >
        <label
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            gap: '10px',
            cursor: 'pointer',
            margin: 0,
          }}
        >
          <div>
            <span
              style={{
                fontSize: '0.85rem',
                color: '#212529',
                fontFamily: 'Roboto, sans-serif',
                fontWeight: '1000',
              }}
            >
              Contrato Especial
            </span>
            <input
              type="checkbox"
              {...register('contrato_especial')}
              style={{
                cursor: 'pointer',
                width: '18px',
                height: '18px',
                marginLeft: '10px',
              }}
            />
            <p
              style={{
                margin: '0.25rem 0 0 0',
                fontSize: '0.75rem',
                color: '#6c757d',
                fontFamily: 'Roboto, sans-serif',
              }}
            >
              Marcar como contrato especial (sem reajuste)
            </p>
          </div>
        </label>
      </div>

      {/* Campo de status só aparece na edição de contratos existentes */}
      {contrato && (
        <div className="form-row single-column">
          <FormField label="Status" error={errors.status?.message}>
            <select {...register('status')}>
              <option value="ativo">Ativo</option>
              <option value="inativo">Inativo</option>
              <option value="a_vencer">A Vencer</option>
              <option value="vencido">Vencido</option>
              <option value="cancelado">Cancelado</option>
              <option value="finalizado">Finalizado</option>
              <option value="inadimplente">Inadimplente</option>
            </select>
          </FormField>
        </div>
      )}

      <div className="form-calculations">
        <h4>Resumo {isPagoAVista ? '- Pago à Vista' : 'do Financiamento'}</h4>
        {isPagoAVista ? (
          <div className="calculation-message">
            <p>✓ Este contrato será finalizado imediatamente após criação</p>
            <div className="calculation-row calculation-total">
              <span>Valor Total:</span>
              <strong>R$ {Number(valorTotal).toFixed(2)}</strong>
            </div>
            <div className="calculation-row">
              <span>Status:</span>
              <strong>FINALIZADO</strong>
            </div>
            <div className="calculation-row">
              <span>Parcelas:</span>
              <strong>0 (Sem parcelamento)</strong>
            </div>
          </div>
        ) : valorTotal && quantidadeParcelas && valorParcelaCalculado !== null && !isNaN(valorParcelaCalculado) ? (
          <>
            <div className="calculation-row">
              <span>Valor Total:</span>
              <strong>R$ {Number(valorTotal).toFixed(2)}</strong>
            </div>
            {typeof valorEntrada === 'number' && valorEntrada > 0 && (
              <div className="calculation-row">
                <span>Valor Entrada:</span>
                <strong>R$ {valorEntrada.toFixed(2)}</strong>
              </div>
            )}
            <div className="calculation-row">
              <span>Saldo Financiado:</span>
              <strong>R$ {saldoFinanciado !== null && !isNaN(saldoFinanciado) ? saldoFinanciado.toFixed(2) : '0.00'}</strong>
            </div>
            <div className="calculation-row">
              <span>Quantidade de Parcelas:</span>
              <strong>{quantidadeParcelas}</strong>
            </div>
            <div className="calculation-row">
              <span>Primeira Parcela:</span>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  marginLeft: 'auto',
                }}
              >
                <strong>
                  R$ {!isNaN(Number(primeiraParcela)) && primeiraParcela ? Number(primeiraParcela).toFixed(2) : valorParcelaCalculado?.toFixed(2)}
                </strong>
                {primeiraParcela && !isNaN(Number(primeiraParcela)) && Number(primeiraParcela) !== valorParcelaCalculado && (
                  <span
                    style={{
                      fontSize: '0.85rem',
                      color: '#6c757d',
                      fontFamily: 'Roboto, sans-serif',
                      whiteSpace: 'nowrap',
                    }}
                  ></span>
                )}
              </div>
            </div>
            {quantidadeParcelas && valorParcelaCalculado && saldoFinanciado !== null && (
              <div className="calculation-row calculation-total">
                <span>Total a Financiar:</span>
                <strong>R$ {saldoFinanciado.toFixed(2)}</strong>
              </div>
            )}
          </>
        ) : (
          <div className="calculation-message">
            <p>Preencha os campos obrigatórios abaixo para visualizar o resumo {isPagoAVista ? '' : 'do financiamento'}:</p>
            <ul>
              {!valorTotal && <li>Valor Total (R$)</li>}
              {!isPagoAVista && !quantidadeParcelas && <li>Quantidade de Parcelas</li>}
            </ul>
          </div>
        )}
      </div>

      <div className="form-actions">
        <button type="button" className="btn-cancel" onClick={onCancel} disabled={isLoading}>
          Cancelar
        </button>
        <button type="submit" className="btn-primary" disabled={isLoading} data-testid="contrato-submit-btn">
          {isLoading ? 'Salvando...' : contrato ? 'Atualizar' : isPagoAVista ? 'Finalizar Contrato' : 'Criar'}
        </button>
      </div>
    </form>
  );
};
