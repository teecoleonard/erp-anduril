import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { empresaService, UpdateDadosEmpresaDto } from '../../services/empresa.service';
import { notificationService } from '../../services/notification.service';
import { formatCPFCNPJ } from '../../utils/formatters';
import './Empresa.css';

export const Empresa = () => {
  const queryClient = useQueryClient();
  const [formData, setFormData] = useState<UpdateDadosEmpresaDto>({});
  const [hasChanges, setHasChanges] = useState(false);

  const { data: empresa, isLoading } = useQuery({
    queryKey: ['empresa'],
    queryFn: empresaService.getDadosEmpresa,
  });

  const updateMutation = useMutation({
    mutationFn: empresaService.updateDadosEmpresa,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['empresa'] });
      notificationService.success('✓ Dados atualizados', 'Dados da empresa foram atualizados com sucesso!');
      setHasChanges(false);
      setFormData({});
    },
    onError: (error: any) => {
      notificationService.error('Erro ao atualizar', error?.response?.data?.message || 'Erro ao atualizar dados da empresa');
    },
  });

  const handleChange = (field: keyof UpdateDadosEmpresaDto, value: any) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    setHasChanges(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    // Valida a força do CPF/CNPJ
    const tipoInscricao = displayData.tipo_inscricao;
    const numeroInscricao = displayData.numero_inscricao.replace(/\D/g, '');
    
    if (tipoInscricao === '1' && numeroInscricao.length !== 11) {
      notificationService.error('CPF inválido', 'CPF deve conter 11 dígitos');
      return;
    }
    if (tipoInscricao === '2' && numeroInscricao.length !== 14) {
      notificationService.error('CNPJ inválido', 'CNPJ deve conter 14 dígitos');
      return;
    }
    
    updateMutation.mutate(formData);
  };

  const handleReset = () => {
    setFormData({});
    setHasChanges(false);
  };

  if (isLoading) {
    return <div className="empresa-page">Carregando...</div>;
  }

  const currentData = empresa || {
    tipo_inscricao: '2' as const,
    numero_inscricao: '',
    codigo_transmissao: '',
    nome_empresa: '',
    agencia: '',
    digito_agencia: '',
    conta_corrente: '',
    digito_conta: '',
    carteira: '01',
  };

  const displayData = {
    tipo_inscricao: formData.tipo_inscricao ?? currentData.tipo_inscricao,
    numero_inscricao: formData.numero_inscricao ?? currentData.numero_inscricao,
    codigo_transmissao: formData.codigo_transmissao ?? currentData.codigo_transmissao,
    nome_empresa: formData.nome_empresa ?? currentData.nome_empresa,
    agencia: formData.agencia ?? currentData.agencia,
    digito_agencia: formData.digito_agencia ?? currentData.digito_agencia,
    conta_corrente: formData.conta_corrente ?? currentData.conta_corrente,
    digito_conta: formData.digito_conta ?? currentData.digito_conta,
    carteira: formData.carteira ?? currentData.carteira,
  };

  return (
    <div className="empresa-page">
      <div className="page-header">
        <h1>Dados da Empresa</h1>
        <p>Configure os dados da empresa para geração de remessas CNAB 240</p>
      </div>

      <form onSubmit={handleSubmit} className="empresa-form">
        <div className="form-section">
          <h3>📋 Identificação</h3>
          
          <div className="form-row">
            <div className="form-field">
              <label>
                <span>Tipo de Inscrição</span><span className="required"> *</span>
              </label>
              <select
                value={displayData.tipo_inscricao}
                onChange={(e) => handleChange('tipo_inscricao', e.target.value as '1' | '2')}
                required
              >
                <option value="1">CPF</option>
                <option value="2">CNPJ</option>
              </select>
            </div>

            <div className="form-field">
              <label>
                <span>{displayData.tipo_inscricao === '1' ? 'CPF' : 'CNPJ'}</span><span className="required"> *</span>
              </label>
              <input
                type="text"
                value={formatCPFCNPJ(displayData.numero_inscricao)}
                onChange={(e) => {
                  const value = e.target.value.replace(/\D/g, '');
                  handleChange('numero_inscricao', value);
                }}
                placeholder={displayData.tipo_inscricao === '1' ? '000.000.000-00' : '00.000.000/0000-00'}
                maxLength={displayData.tipo_inscricao === '1' ? 11 : 14}
                required
              />
            </div>
          </div>

          <div className="form-field">
            <label>
              <span>Nome da Empresa</span><span className="required"> *</span>
              <small>(Máximo 30 caracteres para CNAB)</small>
            </label>
            <input
              type="text"
              value={displayData.nome_empresa}
              onChange={(e) => {
                const value = e.target.value.substring(0, 30);
                handleChange('nome_empresa', value);
              }}
              placeholder="Nome da empresa"
              maxLength={30}
              required
            />
            <small className="char-count">{displayData.nome_empresa.length}/30 caracteres</small>
          </div>

          <div className="form-field">
            <label>Código de Transmissão</label>
            <input
              type="text"
              value={displayData.codigo_transmissao || ''}
              onChange={(e) => handleChange('codigo_transmissao', e.target.value)}
              placeholder="Código de transmissão do banco"
            />
          </div>
        </div>

        <div className="form-section">
          <h3>🏦 Dados Bancários (Sicoob)</h3>
          
          <div className="form-row">
            <div className="form-field">
              <label>Agência</label>
              <input
                type="text"
                value={displayData.agencia || ''}
                onChange={(e) => handleChange('agencia', e.target.value.replace(/\D/g, ''))}
                placeholder="00000"
                maxLength={5}
              />
            </div>

            <div className="form-field">
              <label>Dígito da Agência</label>
              <input
                type="text"
                value={displayData.digito_agencia || ''}
                onChange={(e) => handleChange('digito_agencia', e.target.value)}
                placeholder="X"
                maxLength={1}
              />
            </div>
          </div>

          <div className="form-row">
            <div className="form-field">
              <label>Conta Corrente</label>
              <input
                type="text"
                value={displayData.conta_corrente || ''}
                onChange={(e) => handleChange('conta_corrente', e.target.value.replace(/\D/g, ''))}
                placeholder="000000000"
                maxLength={9}
              />
            </div>

            <div className="form-field">
              <label>Dígito da Conta</label>
              <input
                type="text"
                value={displayData.digito_conta || ''}
                onChange={(e) => handleChange('digito_conta', e.target.value)}
                placeholder="X"
                maxLength={1}
              />
            </div>
          </div>

          <div className="form-field">
            <label>Carteira</label>
            <input
              type="text"
              value={displayData.carteira || '01'}
              onChange={(e) => handleChange('carteira', e.target.value)}
              placeholder="01"
              maxLength={2}
            />
          </div>
        </div>

        <div className="form-actions">
          <button
            type="button"
            className="btn-secondary"
            onClick={handleReset}
            disabled={!hasChanges || updateMutation.isPending}
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="btn-primary"
            disabled={!hasChanges || updateMutation.isPending}
          >
            {updateMutation.isPending ? 'Salvando...' : 'Salvar Dados'}
          </button>
        </div>
      </form>
    </div>
  );
};
