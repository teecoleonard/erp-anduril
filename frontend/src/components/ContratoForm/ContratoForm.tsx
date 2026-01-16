import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useMemo } from 'react';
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

export const ContratoForm = ({
  contrato,
  clientes,
  terrenos,
  onSubmit,
  onCancel,
  isLoading,
  onHasChangesChange,
}: ContratoFormProps) => {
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
        prazo: contrato.prazo ?? undefined,
        taxa: contrato.taxa ?? undefined,
        corretor: contrato.corretor || '',
        vencimento: contrato.vencimento || '',
        primeira_parcela: contrato.primeira_parcela ?? undefined,
        status: contrato.status || 'ativo',
      };
    }
    return {
      status: 'ativo',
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

  // Preencher valor_total automaticamente quando um terreno for selecionado
  // IMPORTANTE: Este efeito só deve rodar quando o terreno muda, não quando os valores do formulário mudam
  useEffect(() => {
    if (terrenoId && !contrato) {
      // Preenche automaticamente o valor_total com o preço do terreno quando um terreno é selecionado
      const terrenoSelecionado = terrenos.find((t) => t.id === terrenoId);
      if (terrenoSelecionado && terrenoSelecionado.preco) {
        // Sempre preencher o valor_total com o preço do terreno quando selecionar um terreno
        setValue('valor_total', terrenoSelecionado.preco, { shouldDirty: true });
      }
    }
    // Removidas as dependências dos valores observados para evitar loop infinito e permitir edição livre
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [terrenoId, terrenos, setValue, contrato]);
  
  // Calcular valores derivados em tempo real
  const saldoFinanciado = 
    valorTotal && valorEntrada !== undefined && valorEntrada !== null
      ? Math.round((Number(valorTotal) - Number(valorEntrada)) * 100) / 100
      : null;
  
  const valorParcelaCalculado = 
    saldoFinanciado !== null && quantidadeParcelas && quantidadeParcelas > 0
      ? Math.round((saldoFinanciado / Number(quantidadeParcelas)) * 100) / 100
      : null;

  // Atualizar primeira_parcela automaticamente com o valor calculado
  // O valor é atualizado sempre que o cálculo mudar, mas o usuário pode editar manualmente
  useEffect(() => {
    if (valorParcelaCalculado !== null && !isNaN(valorParcelaCalculado)) {
      // Sempre atualizar com o valor calculado (usuário pode editar depois)
      setValue('primeira_parcela', valorParcelaCalculado, { shouldDirty: false });
    }
  }, [valorParcelaCalculado, setValue]);

  return (
    <form onSubmit={handleSubmit(onSubmit as any)} className="contrato-form">
      <div className="form-row">
        <FormField label="Número do Contrato" error={errors.numero_contrato?.message} required>
          <input
            type="text"
            {...register('numero_contrato')}
            className={errors.numero_contrato ? 'error' : ''}
            disabled={!!contrato}
            placeholder="Ex: 2025-001"
          />
        </FormField>

        <FormField label="Cliente" error={errors.cliente_id?.message} required>
          <select
            {...register('cliente_id', { valueAsNumber: true })}
            className={errors.cliente_id ? 'error' : ''}
            disabled={!!contrato}
          >
            <option value="">Selecione um cliente</option>
            {clientes.map((cliente) => (
              <option key={cliente.id} value={cliente.id}>
                {cliente.nome_completo} - {cliente.cpf_cnpj}
              </option>
            ))}
          </select>
        </FormField>

        <FormField label="Terreno" error={errors.terreno_id?.message} required>
          <select
            {...register('terreno_id', { valueAsNumber: true })}
            className={errors.terreno_id ? 'error' : ''}
            disabled={!!contrato}
          >
            <option value="">Selecione um terreno</option>
            {terrenos
              .filter((t) => t.status === 'disponivel' || t.id === contrato?.terreno_id)
              .map((terreno) => (
                <option key={terreno.id} value={terreno.id}>
                  {terreno.codigo} {terreno.area ? `- ${terreno.area}m²` : ''} {terreno.lote ? `- Lote ${terreno.lote}` : ''} {terreno.quadra ? `- Quadra ${terreno.quadra}` : ''}
                </option>
              ))}
          </select>
        </FormField>
      </div>

      <div className="form-row">
        <FormField 
          label="Valor Total (R$)" 
          error={errors.valor_total?.message} 
          required
          hint="Preencha sem ponto, apenas vírgula."
        >
          <input
            type="number"
            step="0.01"
            min="0.01"
            {...register('valor_total', { valueAsNumber: true })}
            className={errors.valor_total ? 'error' : ''}
          />
        </FormField>

        <FormField 
          label="Valor Entrada (R$)" 
          error={errors.valor_entrada?.message}
          hint="Preencha sem ponto, apenas vírgula."
        >
          <input
            type="number"
            step="0.01"
            min="0"
            {...register('valor_entrada', { valueAsNumber: true })}
          />
        </FormField>
      </div>

      <div className="form-row">
        <FormField
          label="Quantidade de Parcelas"
          error={errors.quantidade_parcelas?.message}
          required
        >
          <input
            type="number"
            min="1"
            {...register('quantidade_parcelas', { valueAsNumber: true })}
            className={errors.quantidade_parcelas ? 'error' : ''}
          />
        </FormField>

        <FormField label="Prazo (meses)" error={errors.prazo?.message}>
          <input
            type="number"
            min="1"
            {...register('prazo', { valueAsNumber: true })}
          />
        </FormField>
      </div>

      <div className="form-row">
        <FormField label="Taxa (%)" error={errors.taxa?.message}>
          <input
            type="number"
            step="0.01"
            min="0"
            {...register('taxa', { 
              valueAsNumber: true,
              setValueAs: (v) => (v === '' || v === null || v === undefined ? undefined : Number(v))
            })}
          />
        </FormField>

        <FormField label="Data de Vencimento" error={errors.vencimento?.message}>
          <input type="date" {...register('vencimento')} />
        </FormField>
      </div>

      <div className="form-row">
        <FormField label="Nome Corretor" error={errors.corretor?.message}>
          <input type="text" {...register('corretor')} />
        </FormField>

        <FormField 
          label="Primeira Parcela (R$)" 
          error={errors.primeira_parcela?.message}
          hint={valorParcelaCalculado !== null 
            ? "Valor calculado automaticamente. Você pode editar se necessário."
            : "Preencha sem ponto, apenas vírgula."
          }
        >
          <input
            type="number"
            step="0.01"
            min="0"
            {...register('primeira_parcela', { valueAsNumber: true })}
          />
        </FormField>
      </div>

      {/* Campo de status só aparece na edição de contratos existentes */}
      {contrato && (
        <FormField label="Status" error={errors.status?.message}>
          <select {...register('status')}>
            <option value="ativo">Ativo</option>
            <option value="inativo">Inativo</option>
            <option value="cancelado">Cancelado</option>
            <option value="finalizado">Finalizado</option>
            <option value="inadimplente">Inadimplente</option>
          </select>
        </FormField>
      )}

      <div className="form-calculations">
        <h4>Resumo do Financiamento</h4>
        {valorTotal && quantidadeParcelas && saldoFinanciado !== null && valorParcelaCalculado !== null && !isNaN(saldoFinanciado) && !isNaN(valorParcelaCalculado) ? (
          <>
            <div className="calculation-row">
              <span>Valor Total:</span>
              <strong>R$ {Number(valorTotal).toFixed(2)}</strong>
            </div>
            {valorEntrada && valorEntrada > 0 && (
              <div className="calculation-row">
                <span>Valor Entrada:</span>
                <strong>R$ {Number(valorEntrada).toFixed(2)}</strong>
              </div>
            )}
            <div className="calculation-row">
              <span>Saldo Financiado:</span>
              <strong>R$ {saldoFinanciado.toFixed(2)}</strong>
            </div>
            <div className="calculation-row">
              <span>Quantidade de Parcelas:</span>
              <strong>{quantidadeParcelas}</strong>
            </div>
            <div className="calculation-row">
              <span>Primeira Parcela:</span>
              <strong>R$ {Number(primeiraParcela || valorParcelaCalculado).toFixed(2)}</strong>
              {primeiraParcela && primeiraParcela !== valorParcelaCalculado && (
                <span style={{ fontSize: '0.85rem', color: '#6c757d', marginLeft: '0.5rem' }}>
                  (personalizada)
                </span>
              )}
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
            <p>Preencha os campos obrigatórios abaixo para visualizar o resumo do financiamento:</p>
            <ul>
              {!valorTotal && <li>Valor Total (R$)</li>}
              {!quantidadeParcelas && <li>Quantidade de Parcelas</li>}
            </ul>
          </div>
        )}
      </div>

      <div className="form-actions">
        <button type="button" className="btn-secondary" onClick={onCancel} disabled={isLoading}>
          Cancelar
        </button>
        <button type="submit" className="btn-primary" disabled={isLoading}>
          {isLoading ? 'Salvando...' : contrato ? 'Atualizar' : 'Criar'}
        </button>
      </div>
    </form>
  );
};

