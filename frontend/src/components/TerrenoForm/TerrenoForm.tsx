import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { FormField } from '../FormField/FormField';
import { terrenoSchema, TerrenoFormData } from '../../schemas/terreno.schema';
import { Terreno } from '../../types';
import './TerrenoForm.css';

interface TerrenoFormProps {
  terreno?: Terreno;
  onSubmit: (data: TerrenoFormData) => void | Promise<void>;
  onCancel: () => void;
  isLoading?: boolean;
}

export const TerrenoForm = ({ terreno, onSubmit, onCancel, isLoading }: TerrenoFormProps) => {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<TerrenoFormData>({
    resolver: zodResolver(terrenoSchema),
    defaultValues: terreno
      ? {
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
        }
      : {
          status: 'disponivel',
        },
  });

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

