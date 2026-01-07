import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { FormField } from '../FormField/FormField';
import { MaskedInput } from '../MaskedInput/MaskedInput';
import { cadastroContratualSchema, CadastroContratualFormData } from '../../schemas/cadastro-contratual.schema';
import { CadastroContratual } from '../../types';
import './ClienteForm.css';

interface ClienteFormProps {
  cliente?: CadastroContratual;
  onSubmit: (data: CadastroContratualFormData) => void | Promise<void>;
  onCancel: () => void;
  isLoading?: boolean;
}

export const ClienteForm = ({ cliente, onSubmit, onCancel, isLoading }: ClienteFormProps) => {
  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm<CadastroContratualFormData>({
    resolver: zodResolver(cadastroContratualSchema),
    defaultValues: cliente
      ? {
          nome_completo: cliente.nome_completo,
          nacionalidade: cliente.nacionalidade || '',
          estado_civil: cliente.estado_civil || '',
          profissao: cliente.profissao || '',
          data_de_nascimento: cliente.data_de_nascimento || '',
          naturalidade: cliente.naturalidade || '',
          nome_do_pai: cliente.nome_do_pai || '',
          nome_da_mae: cliente.nome_da_mae || '',
          rg: cliente.rg || '',
          orgao_emissor: cliente.orgao_emissor || '',
          cpf_cnpj: cliente.cpf_cnpj,
          endereco_completo: cliente.endereco_completo || '',
          bairro: cliente.bairro || '',
          cidade: cliente.cidade || '',
          uf: cliente.uf || '',
          cep: cliente.cep || '',
          email: cliente.email || '',
          telefone: cliente.telefone || '',
        }
      : undefined,
  });

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="cliente-form">
      <div className="form-section">
        <h3>Dados Pessoais</h3>
        <FormField label="Nome Completo" error={errors.nome_completo?.message} required>
          <input
            type="text"
            {...register('nome_completo')}
            className={errors.nome_completo ? 'error' : ''}
          />
        </FormField>

        <div className="form-row">
          <FormField label="CPF/CNPJ" error={errors.cpf_cnpj?.message} required>
            <Controller
              name="cpf_cnpj"
              control={control}
              render={({ field }) => (
                <MaskedInput
                  mask="cpfCnpj"
                  {...field}
                  className={errors.cpf_cnpj ? 'error' : ''}
                  placeholder="000.000.000-00 ou 00.000.000/0000-00"
                />
              )}
            />
          </FormField>

          <FormField label="RG" error={errors.rg?.message}>
            <input type="text" {...register('rg')} />
          </FormField>
        </div>

        <div className="form-row">
          <FormField label="Data de Nascimento" error={errors.data_de_nascimento?.message}>
            <input type="date" {...register('data_de_nascimento')} />
          </FormField>

          <FormField label="Estado Civil" error={errors.estado_civil?.message}>
            <select {...register('estado_civil')}>
              <option value="">Selecione</option>
              <option value="solteiro">Solteiro(a)</option>
              <option value="casado">Casado(a)</option>
              <option value="divorciado">Divorciado(a)</option>
              <option value="viuvo">Viúvo(a)</option>
              <option value="uniao_estavel">União Estável</option>
            </select>
          </FormField>
        </div>

        <div className="form-row">
          <FormField label="Nacionalidade" error={errors.nacionalidade?.message}>
            <input type="text" {...register('nacionalidade')} />
          </FormField>

          <FormField label="Naturalidade" error={errors.naturalidade?.message}>
            <input type="text" {...register('naturalidade')} />
          </FormField>
        </div>

        <FormField label="Profissão" error={errors.profissao?.message}>
          <input type="text" {...register('profissao')} />
        </FormField>
      </div>

      <div className="form-section">
        <h3>Endereço</h3>
        <FormField label="Endereço Completo" error={errors.endereco_completo?.message}>
          <input type="text" {...register('endereco_completo')} />
        </FormField>

        <div className="form-row">
          <FormField label="Bairro" error={errors.bairro?.message}>
            <input type="text" {...register('bairro')} />
          </FormField>

          <FormField label="Cidade" error={errors.cidade?.message}>
            <input type="text" {...register('cidade')} />
          </FormField>
        </div>

        <div className="form-row">
          <FormField label="UF" error={errors.uf?.message}>
            <input type="text" maxLength={2} {...register('uf')} placeholder="SP" />
          </FormField>

          <FormField label="CEP" error={errors.cep?.message}>
            <Controller
              name="cep"
              control={control}
              render={({ field }) => (
                <MaskedInput
                  mask="cep"
                  {...field}
                  placeholder="00000-000"
                />
              )}
            />
          </FormField>
        </div>
      </div>

      <div className="form-section">
        <h3>Contato</h3>
        <div className="form-row">
          <FormField label="Email" error={errors.email?.message}>
            <input type="email" {...register('email')} />
          </FormField>

          <FormField label="Telefone" error={errors.telefone?.message}>
            <Controller
              name="telefone"
              control={control}
              render={({ field }) => (
                <MaskedInput
                  mask="phone"
                  {...field}
                  placeholder="(00) 00000-0000"
                />
              )}
            />
          </FormField>
        </div>
      </div>

      <div className="form-actions">
        <button type="button" className="btn-secondary" onClick={onCancel} disabled={isLoading}>
          Cancelar
        </button>
        <button type="submit" className="btn-primary" disabled={isLoading}>
          {isLoading ? 'Salvando...' : cliente ? 'Atualizar' : 'Criar'}
        </button>
      </div>
    </form>
  );
};

