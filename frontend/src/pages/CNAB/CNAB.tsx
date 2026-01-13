import { useState, useEffect } from 'react';
import { useCNAB } from '../../hooks/useCNAB';
import { useBoletos } from '../../hooks/useBoletos';
import { Modal } from '../../components/Modal/Modal';
import downloadService from '../../services/download.service';
import { notificationService } from '../../services/notification.service';
import { formatCurrency, formatDate } from '../../utils/formatters';
import './CNAB.css';

export const CNAB = () => {
  const [isRemessaModalOpen, setIsRemessaModalOpen] = useState(false);
  const [isRetornoModalOpen, setIsRetornoModalOpen] = useState(false);
  const [selectedBoletos, setSelectedBoletos] = useState<number[]>([]);
  const [arquivoPath, setArquivoPath] = useState('');
  const [bancoCodigo, setBancoCodigo] = useState<number | undefined>(undefined);
  const [dataInicial, setDataInicial] = useState<string>('');
  const [dataFinal, setDataFinal] = useState<string>('');
  const [serieTitulos, setSerieTitulos] = useState<string>('');
  const [nomeArquivo, setNomeArquivo] = useState<string>('');
  const [extensaoArquivo, setExtensaoArquivo] = useState<'txt' | 'REM'>('txt');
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

  const gerarNomeArquivoPadrao = () => {
    const hoje = new Date();
    const ano = hoje.getFullYear();
    const mes = String(hoje.getMonth() + 1).padStart(2, '0');
    const dia = String(hoje.getDate()).padStart(2, '0');
    const hora = String(hoje.getHours()).padStart(2, '0');
    const ext = extensaoArquivo === 'REM' ? 'REM' : 'txt';
    return `CBR${ano}${mes}${dia}${hora}.${ext}`;
  };

  // Inicializar nome do arquivo quando o modal abre ou extensão muda
  useEffect(() => {
    if (isRemessaModalOpen && !nomeArquivo) {
      setNomeArquivo(gerarNomeArquivoPadrao());
    }
  }, [isRemessaModalOpen, extensaoArquivo]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleGerarRemessa = async () => {
    if (selectedBoletos.length === 0) {
      notificationService.error('Seleção vazia', 'Selecione pelo menos um boleto para gerar a remessa.');
      return;
    }

    try {
      const filePath = await downloadService.downloadRemessa(
        selectedBoletos,
        bancoCodigo,
        extensaoArquivo,
        nomeArquivo?.trim() || undefined,
        dataInicial?.trim() || undefined,
        dataFinal?.trim() || undefined,
        serieTitulos?.trim() || undefined
      );


      notificationService.success(
        'Remessa gerada e salva com sucesso!',
        `Arquivo salvo em: ${filePath}`
      );

      setIsRemessaModalOpen(false);
      setSelectedBoletos([]);
      setBancoCodigo(undefined);
      setDataInicial('');
      setDataFinal('');
      setSerieTitulos('');
      setNomeArquivo('');
      setExtensaoArquivo('txt');
      setHasChangesRemessa(false);
    } catch (error: any) {
      // Se o usuário cancelou o dialog de save, não mostra erro
      if (error.message === 'Operação cancelada pelo usuário') {
        return;
      }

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
      notificationService.error('Erro ao gerar remessa', errorMessage);
    }
  };

  const handleImportarRetorno = async () => {
    try {
      // Abre dialog para selecionar arquivo
      const selectedFile = await downloadService.selectRetornoFile();
      
      if (!selectedFile) {
        // Usuário cancelou o dialog
        return;
      }

      setArquivoPath(selectedFile);

      const response = await importarRetornoMutation.mutateAsync({
        arquivo_path: selectedFile,
      });

      notificationService.success(
        '✓ Retorno processado com sucesso!',
        `${response.quantidadeBoletos} boletos processados\n` +
        `Liquidados: ${response.boletosLiquidados} | Rejeitados: ${response.boletosRejeitados}\n` +
        `Atualizados: ${response.atualizados} | Não encontrados: ${response.naoEncontrados}`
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
      notificationService.error('Erro ao importar retorno', errorMessage);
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
          setDataInicial('');
          setDataFinal('');
          setSerieTitulos('');
          setNomeArquivo('');
          setExtensaoArquivo('txt');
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
            setDataInicial('');
            setDataFinal('');
            setSerieTitulos('');
            setNomeArquivo('');
            setExtensaoArquivo('txt');
            setHasChangesRemessa(false);
          }
        }}
      >
        <div className="remessa-form">
          <div className="form-section">
            <h3>📋 Configurações da Remessa</h3>
            
            <div className="form-row">
              <div className="form-field">
                <label>
                  <strong>Carteira / Banco para Emissão do Boleto</strong>
                </label>
                <select
                  value={bancoCodigo || 756}
                  onChange={(e) => {
                    const newValue = e.target.value ? parseInt(e.target.value) : 756;
                    setBancoCodigo(newValue);
                    setHasChangesRemessa(true);
                  }}
                >
                  <option value="756">756 - Banco Cooperativo do Brasil (Sicoob)</option>
                </select>
                <small>Banco configurado para geração de remessa</small>
              </div>

              <div className="form-field">
                <label>
                  <strong>Tipos de Movimento Financeiro</strong>
                </label>
                <select defaultValue="01">
                  <option value="01">GERAÇÃO DE MOVIMENTO - 01 - S</option>
                </select>
                <small>Tipo de movimento padrão para remessa</small>
              </div>
            </div>

            <div className="form-row">
              <div className="form-field">
                <label>
                  <strong>Número da Remessa</strong>
                </label>
                <input
                  type="text"
                  value="AUTO"
                  disabled
                  placeholder="Gerado automaticamente"
                />
                <small>Número gerado automaticamente pelo sistema</small>
              </div>

              <div className="form-field">
                <label>
                  <strong>Versão CNAB</strong>
                </label>
                <input
                  type="text"
                  value="Versão 08.4"
                  disabled
                />
                <small>Versão do layout CNAB 240 implementada</small>
              </div>
            </div>

            <div className="form-row">
              <div className="form-field">
                <label>
                  <strong>Data Inicial</strong>
                </label>
                <input
                  type="date"
                  value={dataInicial}
                  onChange={(e) => {
                    setDataInicial(e.target.value);
                    setHasChangesRemessa(true);
                  }}
                />
                <small>Data inicial para filtrar boletos (opcional)</small>
              </div>

              <div className="form-field">
                <label>
                  <strong>Data Final</strong>
                </label>
                <input
                  type="date"
                  value={dataFinal}
                  onChange={(e) => {
                    setDataFinal(e.target.value);
                    setHasChangesRemessa(true);
                  }}
                />
                <small>Data final para filtrar boletos (opcional)</small>
              </div>
            </div>

            <div className="form-row">
              <div className="form-field">
                <label>
                  <strong>Série dos Títulos</strong>
                </label>
                <input
                  type="text"
                  value={serieTitulos}
                  onChange={(e) => {
                    setSerieTitulos(e.target.value);
                    setHasChangesRemessa(true);
                  }}
                  placeholder="Série dos títulos (opcional)"
                />
                <small>Série dos títulos para identificação</small>
              </div>

              <div className="form-field">
                <label>
                  <strong>Extensão do Arquivo</strong>
                </label>
                <select
                  value={extensaoArquivo}
                  onChange={(e) => {
                    setExtensaoArquivo(e.target.value as 'txt' | 'REM');
                    setHasChangesRemessa(true);
                  }}
                >
                  <option value="txt">.txt</option>
                  <option value="REM">.REM</option>
                </select>
                <small>Escolha a extensão do arquivo de remessa</small>
              </div>
            </div>

            <div className="form-row">
              <div className="form-field">
                <label>
                  <strong>Nome do Arquivo a ser gerado</strong>
                </label>
                <input
                  type="text"
                  value={nomeArquivo}
                  onChange={(e) => {
                    setNomeArquivo(e.target.value);
                    setHasChangesRemessa(true);
                  }}
                  placeholder={extensaoArquivo === 'REM' ? 'CBR2017030201.REM' : 'CBR2017030201.txt'}
                />
                <small>Nome do arquivo a ser salvo (inclua extensão .txt ou .REM). Caracteres especiais e path traversal são removidos automaticamente</small>
              </div>
            </div>

            <div className="form-row">
              <div className="form-field">
                <label>
                  <strong>Tipo de Arquivo</strong>
                </label>
                <select defaultValue="CNAB240" disabled>
                  <option value="CNAB240">CNAB 240</option>
                </select>
                <small>Tipo de arquivo padrão do sistema</small>
              </div>

              <div className="form-field">
                <label>
                  <strong>Qtde. de Registros</strong>
                </label>
                <input
                  type="text"
                  value={selectedBoletos.length}
                  disabled
                />
                <small>Quantidade de boletos que será processado</small>
              </div>
            </div>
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
                setDataInicial('');
                setDataFinal('');
                setSerieTitulos('');
                setNomeArquivo('');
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
