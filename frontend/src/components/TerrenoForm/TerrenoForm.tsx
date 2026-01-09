import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useMemo } from 'react';
import { FormField } from '../FormField/FormField';
import { terrenoSchema, TerrenoFormData } from '../../schemas/terreno.schema';
import { Terreno } from '../../types';
import './TerrenoForm.css';

interface TerrenoFormProps {
  terreno?: Terreno;
  onSubmit: (data: TerrenoFormData) => void | Promise<void>;
  onCancel: () => void;
  isLoading?: boolean;
  onHasChangesChange?: (hasChanges: boolean) => void; // Callback para notificar mudanças
}

export const TerrenoForm = ({ terreno, onSubmit, onCancel, isLoading, onHasChangesChange }: TerrenoFormProps) => {
  // Calcular valores padrão do formulário (usar useMemo para evitar recriação desnecessária)
  const defaultValues = useMemo<TerrenoFormData>(() => {
    if (terreno) {
      return {
        codigo: terreno.codigo,
        descricao: terreno.descricao || '',
        lote: terreno.lote || '',
        quadra: terreno.quadra || '',
        area: terreno.area,
        valor_bruto: terreno.valor_bruto,
        valor_nominal: terreno.valor_nominal,
        valor_entrada: terreno.valor_entrada,
        quantidade_parcelas: terreno.quantidade_parcelas,
        correcao: terreno.correcao,
        condicoes_pagamento: terreno.condicoes_pagamento || '',
        status: terreno.status,
      };
    }
    return {
      status: 'disponivel',
    } as TerrenoFormData;
  }, [terreno]);

  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors, isDirty },
  } = useForm<TerrenoFormData>({
    resolver: zodResolver(terrenoSchema),
    defaultValues,
  });

  // Atualizar valores do formulário quando o terreno mudar (importante para edição)
  // Resetar quando o terreno mudar (objeto completo, não apenas ID) para garantir que dados atualizados sejam carregados
  useEffect(() => {
    reset(defaultValues, { keepDefaultValues: false });
  }, [defaultValues, reset]); // Resetar quando defaultValues mudar (que depende do terreno completo)

  // Notificar mudanças no formulário
  useEffect(() => {
    if (onHasChangesChange) {
      onHasChangesChange(isDirty);
    }
  }, [isDirty, onHasChangesChange]);

  const valorNominal = watch('valor_nominal');
  const valorEntrada = watch('valor_entrada');
  const quantidadeParcelas = watch('quantidade_parcelas');

  // Calcular valores derivados em tempo real
  const saldoFinanciado = 
    valorNominal && valorEntrada !== undefined && valorEntrada !== null
      ? Math.round((Number(valorNominal) - Number(valorEntrada)) * 100) / 100
      : null;
  
  const valorParcelaCalculado = 
    saldoFinanciado !== null && quantidadeParcelas && quantidadeParcelas > 0
      ? Math.round((saldoFinanciado / Number(quantidadeParcelas)) * 100) / 100
      : null;

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="terreno-form">
      <FormField label="Código" error={errors.codigo?.message} required>
        <input
          type="text"
          {...register('codigo')}
          className={errors.codigo ? 'error' : ''}
        />
      </FormField>

      <FormField label="Descrição" error={errors.descricao?.message}>
        <textarea {...register('descricao')} />
      </FormField>

      <div className="form-row">
        <FormField label="Lote" error={errors.lote?.message}>
          <input
            type="text"
            {...register('lote')}
          />
        </FormField>

        <FormField label="Quadra" error={errors.quadra?.message}>
          <input
            type="text"
            {...register('quadra')}
          />
        </FormField>
      </div>

      <div className="form-row">
        <FormField label="Área (m²)" error={errors.area?.message}>
          <input
            type="number"
            step="0.01"
            min="0"
            {...register('area', { valueAsNumber: true })}
          />
        </FormField>

        <FormField label="Status" error={errors.status?.message}>
          <select {...register('status')}>
            <option value="disponivel">Disponível</option>
            <option value="reservado">Reservado</option>
            <option value="vendido">Vendido</option>
          </select>
        </FormField>
      </div>

      <div className="form-row">
        <FormField label="Valor Bruto (R$)" error={errors.valor_bruto?.message} required>
          <input
            type="number"
            step="0.01"
            min="0"
            {...register('valor_bruto', { valueAsNumber: true })}
            className={errors.valor_bruto ? 'error' : ''}
          />
        </FormField>

        <FormField label="Valor Nominal (R$)" error={errors.valor_nominal?.message} required>
          <input
            type="number"
            step="0.01"
            min="0"
            {...register('valor_nominal', { valueAsNumber: true })}
            className={errors.valor_nominal ? 'error' : ''}
          />
        </FormField>
      </div>

      <div className="form-row">
        <FormField label="Valor Entrada (R$)" error={errors.valor_entrada?.message}>
          <input
            type="number"
            step="0.01"
            min="0"
            {...register('valor_entrada', { valueAsNumber: true })}
          />
        </FormField>

        <FormField label="Quantidade de Parcelas" error={errors.quantidade_parcelas?.message}>
          <input
            type="number"
            min="1"
            {...register('quantidade_parcelas', { valueAsNumber: true })}
          />
        </FormField>
      </div>

      <div className="form-row">
        <FormField label="Correção (%)" error={errors.correcao?.message}>
          <input
            type="number"
            step="0.01"
            min="0"
            {...register('correcao', { valueAsNumber: true })}
          />
        </FormField>
      </div>

      <FormField label="Condições de Pagamento" error={errors.condicoes_pagamento?.message}>
        <textarea {...register('condicoes_pagamento')} />
      </FormField>

      {valorNominal && quantidadeParcelas && saldoFinanciado !== null && valorParcelaCalculado !== null && !isNaN(saldoFinanciado) && !isNaN(valorParcelaCalculado) && (
        <div className="form-calculations">
          <h4>Resumo do Financiamento</h4>
          <div className="calculation-row">
            <span>Valor Nominal:</span>
            <strong>R$ {Number(valorNominal).toFixed(2)}</strong>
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
            <span>Valor da Parcela:</span>
            <strong>R$ {valorParcelaCalculado.toFixed(2)}</strong>
          </div>
          {quantidadeParcelas && valorParcelaCalculado && (
            <div className="calculation-row calculation-total">
              <span>Total a Financiar:</span>
              <strong>R$ {(valorParcelaCalculado * quantidadeParcelas).toFixed(2)}</strong>
            </div>
          )}
        </div>
      )}

      <div className="form-actions">
        <button type="button" className="btn-secondary" onClick={onCancel} disabled={isLoading}>
          Cancelar
        </button>
        <button type="submit" className="btn-primary" disabled={isLoading}>
          {isLoading ? 'Salvando...' : terreno ? 'Atualizar' : 'Criar'}
        </button>
      </div>
    </form>
  );
};

