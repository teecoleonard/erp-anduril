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
        matricula: terreno.matricula || '',
        descricao: terreno.descricao || '',
        lote: terreno.lote || '',
        quadra: terreno.quadra || '',
        area: terreno.area,
        logradouro: terreno.logradouro || '',
        preco: terreno.preco,
        custo: terreno.custo,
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

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="form-section" data-testid="terreno-form">
      <FormField label="Matrícula" error={errors.matricula?.message}>
        <input
          type="text"
          {...register('matricula')}
          className={errors.matricula ? 'error' : ''}
          data-testid="terreno-matricula-input"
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

      <FormField label="Logradouro" error={errors.logradouro?.message}>
        <input
          type="text"
          {...register('logradouro')}
        />
      </FormField>

      <div className="form-row">
        <FormField label="Preço (R$)" error={errors.preco?.message} required>
          <input
            type="number"
            step="0.01"
            min="0"
            {...register('preco', { valueAsNumber: true })}
            className={errors.preco ? 'error' : ''}
            data-testid="terreno-preco-input"
          />
        </FormField>

        <FormField label="Custo (R$)" error={errors.custo?.message}>
          <input
            type="number"
            step="0.01"
            min="0"
            {...register('custo', { valueAsNumber: true })}
          />
        </FormField>
      </div>

      <FormField label="Condições de Pagamento" error={errors.condicoes_pagamento?.message}>
        <textarea {...register('condicoes_pagamento')} />
      </FormField>

      <div className="form-actions">
        <button type="button" className="btn-secondary" onClick={onCancel} disabled={isLoading}>
          Cancelar
        </button>
        <button type="submit" className="btn-primary" disabled={isLoading} data-testid="terreno-submit-btn">
          {isLoading ? 'Salvando...' : terreno ? 'Atualizar' : 'Criar'}
        </button>
      </div>
    </form>
  );
};

