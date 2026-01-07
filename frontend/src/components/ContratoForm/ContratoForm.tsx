import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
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
}

export const ContratoForm = ({
  contrato,
  clientes,
  terrenos,
  onSubmit,
  onCancel,
  isLoading,
}: ContratoFormProps) => {
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<ContratoFormData>({
    resolver: zodResolver(contratoSchema),
    defaultValues: contrato
      ? {
          cliente_id: contrato.cliente_id,
          terreno_id: contrato.terreno_id,
          valor_total: contrato.valor_total,
          valor_entrada: contrato.valor_entrada,
          quantidade_parcelas: contrato.quantidade_parcelas,
          prazo: contrato.prazo,
          taxa: contrato.taxa,
          corretor: contrato.corretor || '',
          vencimento: contrato.vencimento || '',
          primeira_parcela: contrato.primeira_parcela,
          status: contrato.status,
        }
      : {
          status: 'ativo',
        },
  });

  const valorTotal = watch('valor_total');
  const valorEntrada = watch('valor_entrada') || 0;
  const quantidadeParcelas = watch('quantidade_parcelas') || 1;
  const saldoFinanciado = valorTotal - valorEntrada;
  const valorParcela = saldoFinanciado / quantidadeParcelas;

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="contrato-form">
      <div className="form-row">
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
                  {terreno.codigo} - {terreno.metros}m²
                </option>
              ))}
          </select>
        </FormField>
      </div>

      <div className="form-row">
        <FormField label="Valor Total (R$)" error={errors.valor_total?.message} required>
          <input
            type="number"
            step="0.01"
            min="0.01"
            {...register('valor_total', { valueAsNumber: true })}
            className={errors.valor_total ? 'error' : ''}
          />
        </FormField>

        <FormField label="Valor Entrada (R$)" error={errors.valor_entrada?.message}>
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
            {...register('taxa', { valueAsNumber: true })}
          />
        </FormField>

        <FormField label="Data de Vencimento" error={errors.vencimento?.message}>
          <input type="date" {...register('vencimento')} />
        </FormField>
      </div>

      <div className="form-row">
        <FormField label="Corretor" error={errors.corretor?.message}>
          <input type="text" {...register('corretor')} />
        </FormField>

        <FormField label="Primeira Parcela (R$)" error={errors.primeira_parcela?.message}>
          <input
            type="number"
            step="0.01"
            min="0"
            {...register('primeira_parcela', { valueAsNumber: true })}
          />
        </FormField>
      </div>

      <FormField label="Status" error={errors.status?.message}>
        <select {...register('status')}>
          <option value="ativo">Ativo</option>
          <option value="inativo">Inativo</option>
          <option value="cancelado">Cancelado</option>
          <option value="finalizado">Finalizado</option>
        </select>
      </FormField>

      {valorTotal && quantidadeParcelas && (
        <div className="form-calculations">
          <h4>Resumo do Financiamento</h4>
          <div className="calculation-row">
            <span>Saldo Financiado:</span>
            <strong>R$ {saldoFinanciado.toFixed(2)}</strong>
          </div>
          <div className="calculation-row">
            <span>Valor da Parcela:</span>
            <strong>R$ {valorParcela.toFixed(2)}</strong>
          </div>
        </div>
      )}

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

