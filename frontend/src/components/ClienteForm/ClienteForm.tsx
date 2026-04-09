import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useState, useEffect, useMemo } from 'react';
import { FormField } from '../FormField/FormField';
import { MaskedInput } from '../MaskedInput/MaskedInput';
import { cadastroContratualSchema, CadastroContratualFormData } from '../../schemas/cadastro-contratual.schema';
import { CadastroContratual } from '../../types';
import { cepService } from '../../services/cep.service';
import { notificationService } from '../../services/notification.service';
import './ClienteForm.css';

interface ClienteFormProps {
  cliente?: CadastroContratual;
  onSubmit: (data: CadastroContratualFormData) => void | Promise<void>;
  onCancel: () => void;
  isLoading?: boolean;
  onHasChangesChange?: (hasChanges: boolean) => void; // Callback para notificar mudanças
}

export const ClienteForm = ({ cliente, onSubmit, onCancel, isLoading, onHasChangesChange }: ClienteFormProps) => {
  const [isBuscandoCEP, setIsBuscandoCEP] = useState(false);
  
  // Calcular valores padrão do formulário (usar useMemo para evitar recriação desnecessária)
  const defaultValues = useMemo<CadastroContratualFormData | undefined>(() => {
    if (cliente) {
      return {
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
        cpf_cnpj: cliente.cpf_cnpj ? String(cliente.cpf_cnpj) : '',
        endereco_completo: cliente.endereco_completo || '',
        bairro: cliente.bairro || '',
        cidade: cliente.cidade || '',
        uf: cliente.uf || '',
        cep: cliente.cep || '',
        email: cliente.email || '',
        telefone: cliente.telefone || '',
        // Dados do cônjuge
        nome_do_conjuge: cliente.nome_do_conjuge || '',
        data_do_casamento: cliente.data_do_casamento || '',
        regime_de_bens: cliente.regime_de_bens || '',
        livro_do_casamento: cliente.livro_do_casamento || '',
        folhas: cliente.folhas || '',
        termo_matricula: cliente.termo_matricula || '',
        cartorio_do_casamento: cliente.cartorio_do_casamento || '',
        regime_diferente_de_comunhao_parcial: cliente.regime_diferente_de_comunhao_parcial || false,
        escritura_de_pacto_antenupcial: cliente.escritura_de_pacto_antenupcial || false,
        dados_de_registro_do_pacto: cliente.dados_de_registro_do_pacto || '',
        // Dados do companheiro
        uniao_estavel: cliente.uniao_estavel || false,
        dados_da_escritura_publica_de_uniao_estavel: cliente.dados_da_escritura_publica_de_uniao_estavel || '',
        cpf_do_conjuge_companheiro: cliente.cpf_do_conjuge_companheiro ? String(cliente.cpf_do_conjuge_companheiro) : '',
        rg_do_conjuge_companheiro: cliente.rg_do_conjuge_companheiro || '',
        orgao_emissor_do_conjuge_companheiro: cliente.orgao_emissor_do_conjuge_companheiro || '',
        profissao_do_conjuge_companheiro: cliente.profissao_do_conjuge_companheiro || '',
        data_de_nascimento_do_conjuge_companheiro: cliente.data_de_nascimento_do_conjuge_companheiro || '',
        naturalidade_do_conjuge_companheiro: cliente.naturalidade_do_conjuge_companheiro || '',
        email_do_conjuge_companheiro: cliente.email_do_conjuge_companheiro || '',
        telefone_do_conjuge_companheiro: cliente.telefone_do_conjuge_companheiro || '',
      };
    }
    return undefined;
  }, [cliente]);

  const {
    register,
    handleSubmit,
    control,
    setValue,
    watch,
    reset,
    formState: { errors, isDirty },
  } = useForm<CadastroContratualFormData>({
    resolver: zodResolver(cadastroContratualSchema),
    defaultValues,
    mode: 'onTouched', // Mudar para onTouched para reduzir re-renders
    shouldFocusError: false,
    shouldUnregister: false,
  });

  // Resetar formulário apenas quando mudar de cliente
  useEffect(() => {
    if (defaultValues) {
      reset(defaultValues);
    }
  }, [cliente?.id]);

  // Notificar mudanças no formulário
  useEffect(() => {
    if (onHasChangesChange) {
      onHasChangesChange(isDirty);
    }
  }, [isDirty, onHasChangesChange]);

  // Usar watch com callback para não causar re-renders desnecessários
  const [estadoCivil, setEstadoCivil] = useState<string>('');
  const [cepValue, setCepValue] = useState<string>('');
  const mostrarCamposConjuge = estadoCivil === 'casado' || estadoCivil === 'uniao_estavel';

  // Monitorar apenas estado civil e CEP com debounce para evitar re-renders excessivos
  useEffect(() => {
    let timeout: NodeJS.Timeout;
    const subscription = watch(({ estado_civil, cep }) => {
      // Usar timeout para evitar processar eventos muito rapidamente
      timeout = setTimeout(() => {
        setEstadoCivil(estado_civil || '');
        setCepValue(cep || '');
      }, 0); // setTimeout(0) garante que não bloqueie o input
    });
    return () => {
      clearTimeout(timeout);
      subscription.unsubscribe();
    };
  }, [watch]);

  const handleBuscarCEP = async () => {
    const cepValue = watch('cep');
    if (!cepValue || cepValue.replace(/\D/g, '').length !== 8) {
      return;
    }

    setIsBuscandoCEP(true);
    try {
      const endereco = await cepService.buscarPorCEP(cepValue);
      
      if (endereco) {
        setValue('endereco_completo', endereco.logradouro || '');
        setValue('bairro', endereco.bairro || '');
        setValue('cidade', endereco.localidade || '');
        setValue('uf', endereco.uf || '');
        notificationService.success('CEP encontrado', 'Endereço preenchido automaticamente');
      } else {
        notificationService.warning('CEP não encontrado', 'Por favor, preencha o endereço manualmente.');
      }
    } catch (error) {
      console.error('Erro ao buscar CEP:', error);
      notificationService.error('Erro ao buscar CEP', 'Por favor, preencha o endereço manualmente.');
    } finally {
      setIsBuscandoCEP(false);
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="form-section" data-testid="cliente-form">
      <h3>Dados Pessoais</h3>
        <FormField label="Nome Completo" error={errors.nome_completo?.message} required>
          <input
            type="text"
            {...register('nome_completo')}
            className={errors.nome_completo ? 'error' : ''}
            data-testid="cliente-nome-input"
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
                  data-testid="cliente-cpf-input"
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
      <div className="form-section-address">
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
            <div style={{ display: 'flex', gap: '8px' }}>
              <Controller
                name="cep"
                control={control}
                render={({ field }) => (
                  <MaskedInput
                    mask="cep"
                    {...field}
                    placeholder="00000-000"
                    onBlur={() => {
                      field.onBlur();
                      handleBuscarCEP();
                    }}
                    style={{ flex: 1 }}
                  />
                )}
              />
              <button
                className='btn-primary'
                type="button"
                onClick={handleBuscarCEP}
                disabled={isBuscandoCEP || !cepValue || cepValue.replace(/\D/g, '').length !== 8}
                style={{
                  padding: '8px 16px',
                  backgroundColor: '#007bff',
                  color: 'white',
                  border: 'none',
                  position: 'relative',
                  borderRadius: '4px',
                  cursor: isBuscandoCEP || !cepValue || cepValue.replace(/\D/g, '').length !== 8 ? 'not-allowed' : 'pointer',
                  opacity: isBuscandoCEP || !cepValue || cepValue.replace(/\D/g, '').length !== 8 ? 0.6 : 1,
                }}
              >
                {isBuscandoCEP ? 'Buscando...' : 'Buscar'}
              </button>
            </div>
          </FormField>
        </div>
      </div>

      <div className="form-section-address">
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

      {mostrarCamposConjuge && (
        <div className="form-section-address">
          <h3>Dados do Cônjuge/Companheiro</h3>
          <FormField 
            label="Nome do Cônjuge/Companheiro" 
            error={errors.nome_do_conjuge?.message}
            required
          >
            <input type="text" {...register('nome_do_conjuge')} />
          </FormField>

          <div className="form-row">
            <FormField label="CPF do Cônjuge" error={errors.cpf_do_conjuge_companheiro?.message}>
              <Controller
                name="cpf_do_conjuge_companheiro"
                control={control}
                render={({ field }) => (
                  <MaskedInput
                    mask="cpf"
                    {...field}
                    placeholder="000.000.000-00"
                  />
                )}
              />
            </FormField>

            <FormField label="RG do Cônjuge" error={errors.rg_do_conjuge_companheiro?.message}>
              <input type="text" {...register('rg_do_conjuge_companheiro')} />
            </FormField>
          </div>

          <div className="form-row">
            <FormField label="Data de Nascimento do Cônjuge" error={errors.data_de_nascimento_do_conjuge_companheiro?.message}>
              <input type="date" {...register('data_de_nascimento_do_conjuge_companheiro')} />
            </FormField>

            <FormField label="Profissão do Cônjuge" error={errors.profissao_do_conjuge_companheiro?.message}>
              <input type="text" {...register('profissao_do_conjuge_companheiro')} />
            </FormField>
          </div>

          <div className="form-row">
            <FormField label="Email do Cônjuge" error={errors.email_do_conjuge_companheiro?.message}>
              <input type="email" {...register('email_do_conjuge_companheiro')} />
            </FormField>

            <FormField label="Telefone do Cônjuge" error={errors.telefone_do_conjuge_companheiro?.message}>
              <Controller
                name="telefone_do_conjuge_companheiro"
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

          {estadoCivil === 'casado' && (
            <>
              <div className="form-row">
                <FormField label="Data do Casamento" error={errors.data_do_casamento?.message}>
                  <input type="date" {...register('data_do_casamento')} />
                </FormField>

                <FormField label="Regime de Bens" error={errors.regime_de_bens?.message}>
                  <input type="text" {...register('regime_de_bens')} placeholder="Ex: Comunhão Parcial" />
                </FormField>
              </div>

              <div className="form-row">
                <FormField label="Cartório do Casamento" error={errors.cartorio_do_casamento?.message}>
                  <input type="text" {...register('cartorio_do_casamento')} />
                </FormField>

                <FormField label="Livro" error={errors.livro_do_casamento?.message}>
                  <input type="text" {...register('livro_do_casamento')} />
                </FormField>
              </div>
            </>
          )}

          {estadoCivil === 'uniao_estavel' && (
            <FormField label="Dados da Escritura Pública de União Estável" error={errors.dados_da_escritura_publica_de_uniao_estavel?.message}>
              <textarea {...register('dados_da_escritura_publica_de_uniao_estavel')} rows={3} />
            </FormField>
          )}
        </div>
      )}

      <div className="form-actions">
        <button type="button" className="btn-secondary" onClick={onCancel} disabled={isLoading}>
          Cancelar
        </button>
        <button type="submit" className="btn-primary" disabled={isLoading} data-testid="cliente-submit-btn">
          {isLoading ? 'Salvando...' : cliente ? 'Atualizar' : 'Criar'}
        </button>
      </div>
    </form>
  );
};

