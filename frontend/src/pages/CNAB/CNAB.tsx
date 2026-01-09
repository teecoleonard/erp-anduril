import { useState } from 'react';
import { useCNAB } from '../../hooks/useCNAB';
import { useBoletos } from '../../hooks/useBoletos';
import { Modal } from '../../components/Modal/Modal';
import { formatCurrency, formatDate } from '../../utils/formatters';
import './CNAB.css';

export const CNAB = () => {
  const [isRemessaModalOpen, setIsRemessaModalOpen] = useState(false);
  const [isRetornoModalOpen, setIsRetornoModalOpen] = useState(false);
  const [selectedBoletos, setSelectedBoletos] = useState<number[]>([]);
  const [arquivoPath, setArquivoPath] = useState('');
  const [bancoCodigo, setBancoCodigo] = useState<number | undefined>(undefined);
  const [hasChangesRemessa, setHasChangesRemessa] = useState(false);
  const [hasChangesRetorno, setHasChangesRetorno] = useState(false);

  const { gerarRemessaMutation, importarRetornoMutation } = useCNAB();
  const { listQuery } = useBoletos({ status: 'aberto' }); // Apenas boletos abertos (pendentes)

  const boletos = listQuery.data || [];
  const isLoading = listQuery.isLoading;

  const handleToggleBoleto = (boletoId: number) => {
    setSelectedBoletos((prev) => {
      const newSelection = prev.includes(boletoId)
        ? prev.filter((id) => id !== boletoId)
        : [...prev, boletoId];
      setHasChangesRemessa(newSelection.length > 0 || bancoCodigo !== undefined);
      return newSelection;
    });
  };

  const handleSelectAll = () => {
    if (selectedBoletos.length === boletos.length) {
      setSelectedBoletos([]);
      setHasChangesRemessa(bancoCodigo !== undefined);
    } else {
      setSelectedBoletos(boletos.map((b) => b.id));
      setHasChangesRemessa(true);
    }
  };

  const handleGerarRemessa = async () => {
    if (selectedBoletos.length === 0) {
      alert('Selecione pelo menos um boleto para gerar a remessa.');
      return;
    }

    try {
      const response = await gerarRemessaMutation.mutateAsync({
        boleto_ids: selectedBoletos,
        banco_codigo: bancoCodigo,
      });

      alert(
        `Remessa gerada com sucesso!\n\n` +
          `Número da Remessa: ${response.numeroRemessa}\n` +
          `Quantidade de Boletos: ${response.quantidadeBoletos}\n` +
          `Arquivo: ${response.arquivoPath}`,
      );

      setIsRemessaModalOpen(false);
      setSelectedBoletos([]);
      setBancoCodigo(undefined);
      setHasChangesRemessa(false);
    } catch (error: any) {
      let errorMessage = 'Erro ao gerar remessa. Verifique os dados e tente novamente.';
      if (error?.response?.data?.message) {
        if (Array.isArray(error.response.data.message)) {
          errorMessage = error.response.data.message.join(', ');
        } else {
          errorMessage = error.response.data.message;
        }
      } else if (error?.message) {
        errorMessage = error.message;
      }
      alert(errorMessage);
      console.error('Erro ao gerar remessa:', error);
    }
  };

  const handleImportarRetorno = async () => {
    if (!arquivoPath.trim()) {
      alert('Informe o caminho do arquivo de retorno.');
      return;
    }

    try {
      const response = await importarRetornoMutation.mutateAsync({
        arquivo_path: arquivoPath,
      });

      alert(
        `Retorno processado com sucesso!\n\n` +
          `Número do Retorno: ${response.numeroRetorno}\n` +
          `Quantidade de Boletos: ${response.quantidadeBoletos}\n` +
          `Boletos Liquidados: ${response.boletosLiquidados}\n` +
          `Boletos Rejeitados: ${response.boletosRejeitados}\n` +
          `Atualizados: ${response.atualizados}\n` +
          `Não Encontrados: ${response.naoEncontrados}\n` +
          `Erros: ${response.erros}`,
      );

      setIsRetornoModalOpen(false);
      setArquivoPath('');
      setHasChangesRetorno(false);
    } catch (error: any) {
      let errorMessage = 'Erro ao importar retorno. Verifique o arquivo e tente novamente.';
      if (error?.response?.data?.message) {
        if (Array.isArray(error.response.data.message)) {
          errorMessage = error.response.data.message.join(', ');
        } else {
          errorMessage = error.response.data.message;
        }
      } else if (error?.message) {
        errorMessage = error.message;
      }
      alert(errorMessage);
      console.error('Erro ao importar retorno:', error);
    }
  };

  return (
    <div className="cnab-page">
      <div className="page-header">
        <h1>CNAB</h1>
        <p>Gerenciamento de Remessas e Retornos CNAB 240 - Sicoob</p>
      </div>

      <div className="cnab-sections">
        <div className="cnab-card">
          <h2>Remessas</h2>
          <p>Gere arquivos de remessa CNAB 240 no formato Sicoob para envio ao banco</p>
          <button
            className="btn-primary"
            onClick={() => setIsRemessaModalOpen(true)}
            disabled={isLoading}
          >
            Nova Remessa
          </button>
        </div>

        <div className="cnab-card">
          <h2>Retornos</h2>
          <p>Processe arquivos de retorno CNAB 240 do Sicoob</p>
          <button
            className="btn-primary"
            onClick={() => setIsRetornoModalOpen(true)}
            disabled={importarRetornoMutation.isPending}
          >
            Processar Retorno
          </button>
        </div>
      </div>

      {/* Modal Gerar Remessa */}
      <Modal
        isOpen={isRemessaModalOpen}
        onClose={() => {
          setIsRemessaModalOpen(false);
          setSelectedBoletos([]);
          setBancoCodigo(undefined);
          setHasChangesRemessa(false);
        }}
        title="Gerar Remessa CNAB 240 (Sicoob)"
        size="large"
        hasChanges={hasChangesRemessa}
        onRequestClose={() => {
          if (window.confirm('Você tem alterações não salvas. Deseja realmente fechar? O conteúdo será perdido.')) {
            setIsRemessaModalOpen(false);
            setSelectedBoletos([]);
            setBancoCodigo(undefined);
            setHasChangesRemessa(false);
          }
        }}
      >
        <div className="remessa-form">
          <div className="form-section">
            <label>
              <strong>Código do Banco (Opcional)</strong>
              <input
                type="number"
                value={bancoCodigo || ''}
                onChange={(e) => {
                  const newValue = e.target.value ? parseInt(e.target.value) : undefined;
                  setBancoCodigo(newValue);
                  setHasChangesRemessa(selectedBoletos.length > 0 || newValue !== undefined);
                }}
                placeholder="756 (Sicoob - padrão)"
              />
              <small>
                Deixe em branco para usar Sicoob (756) - padrão do sistema. 
                O sistema está configurado para CNAB 240 e atualmente suporta apenas Sicoob.
              </small>
            </label>
          </div>

          <div className="form-section">
            <div className="boletos-header">
              <h3>Selecionar Boletos</h3>
              <button
                type="button"
                className="btn-secondary btn-sm"
                onClick={handleSelectAll}
              >
                {selectedBoletos.length === boletos.length ? 'Desmarcar Todos' : 'Selecionar Todos'}
              </button>
            </div>
            <p className="selected-count">
              {selectedBoletos.length} de {boletos.length} boletos selecionados
            </p>

            {isLoading ? (
              <div className="loading-state">Carregando boletos...</div>
            ) : boletos.length === 0 ? (
              <div className="empty-state">Nenhum boleto pendente encontrado</div>
            ) : (
              <div className="boletos-list">
                {boletos.map((boleto) => (
                  <div
                    key={boleto.id}
                    className={`boleto-item ${selectedBoletos.includes(boleto.id) ? 'selected' : ''}`}
                    onClick={() => handleToggleBoleto(boleto.id)}
                  >
                    <input
                      type="checkbox"
                      checked={selectedBoletos.includes(boleto.id)}
                      onChange={() => handleToggleBoleto(boleto.id)}
                      onClick={(e) => e.stopPropagation()}
                    />
                    <div className="boleto-info">
                      <div className="boleto-main">
                        <strong>{boleto.numero_boleto}</strong>
                        <span className="boleto-value">{formatCurrency(boleto.valor_parcela)}</span>
                      </div>
                      <div className="boleto-details">
                        <span>Vencimento: {formatDate(boleto.data_vencimento)}</span>
                        <span>Parcela: {boleto.parcela}</span>
                        {boleto.nosso_numero && (
                          <span>Nosso Número: {boleto.nosso_numero}</span>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="form-actions">
            <button
              type="button"
              className="btn-secondary"
              onClick={() => {
                setIsRemessaModalOpen(false);
                setSelectedBoletos([]);
                setBancoCodigo(undefined);
                setHasChangesRemessa(false);
              }}
              disabled={gerarRemessaMutation.isPending}
            >
              Cancelar
            </button>
            <button
              type="button"
              className="btn-primary"
              onClick={handleGerarRemessa}
              disabled={gerarRemessaMutation.isPending || selectedBoletos.length === 0}
            >
              {gerarRemessaMutation.isPending ? 'Gerando...' : 'Gerar Remessa'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Modal Importar Retorno */}
      <Modal
        isOpen={isRetornoModalOpen}
        onClose={() => {
          setIsRetornoModalOpen(false);
          setArquivoPath('');
          setHasChangesRetorno(false);
        }}
        title="Importar Retorno CNAB 240 (Sicoob)"
        size="medium"
        hasChanges={hasChangesRetorno}
        onRequestClose={() => {
          if (window.confirm('Você tem alterações não salvas. Deseja realmente fechar? O conteúdo será perdido.')) {
            setIsRetornoModalOpen(false);
            setArquivoPath('');
            setHasChangesRetorno(false);
          }
        }}
      >
        <div className="retorno-form">
          <div className="form-section">
            <label>
              <strong>Caminho do Arquivo de Retorno</strong>
              <input
                type="text"
                value={arquivoPath}
                onChange={(e) => {
                  setArquivoPath(e.target.value);
                  setHasChangesRetorno(e.target.value.trim().length > 0);
                }}
                placeholder="C:\caminho\para\arquivo.txt ou /caminho/para/arquivo.txt"
                disabled={importarRetornoMutation.isPending}
              />
              <small>
                Informe o caminho completo do arquivo de retorno CNAB 240 do Sicoob no sistema de arquivos
              </small>
            </label>
          </div>

          <div className="form-actions">
            <button
              type="button"
              className="btn-secondary"
              onClick={() => {
                setIsRetornoModalOpen(false);
                setArquivoPath('');
                setHasChangesRetorno(false);
              }}
              disabled={importarRetornoMutation.isPending}
            >
              Cancelar
            </button>
            <button
              type="button"
              className="btn-primary"
              onClick={handleImportarRetorno}
              disabled={importarRetornoMutation.isPending || !arquivoPath.trim()}
            >
              {importarRetornoMutation.isPending ? 'Processando...' : 'Processar Retorno'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
