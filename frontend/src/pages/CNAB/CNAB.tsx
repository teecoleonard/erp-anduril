import { useState, useEffect, useRef } from 'react';
import { useCNAB } from '../../hooks/useCNAB';
import { useBoletos } from '../../hooks/useBoletos';
import { useQuery } from '@tanstack/react-query';
import { Modal } from '../../components/Modal/Modal';
import { LoadingSpinner } from '../../components/LoadingSpinner/LoadingSpinner';
import downloadService from '../../services/download.service';
import { notificationService } from '../../services/notification.service';
import { empresaService } from '../../services/empresa.service';
import { cnabService, RemessaHistorico, RetornoHistorico } from '../../services/cnab.service';
import { formatCurrency, formatDate } from '../../utils/formatters';
import './CNAB.css';

export const CNAB = () => {
  const [isRemessaModalOpen, setIsRemessaModalOpen] = useState(false);
  const [isRetornoModalOpen, setIsRetornoModalOpen] = useState(false);
  const [selectedBoletos, setSelectedBoletos] = useState<number[]>([]);
  const [arquivoSelecionado, setArquivoSelecionado] = useState<File | null>(null);
  const [bancoCodigo, setBancoCodigo] = useState<number | undefined>(undefined);
  const [dataInicial, setDataInicial] = useState<string>('');
  const [dataFinal, setDataFinal] = useState<string>('');
  const [serieTitulos, setSerieTitulos] = useState<string>('');
  const [nomeArquivo, setNomeArquivo] = useState<string>('');
  const [extensaoArquivo, setExtensaoArquivo] = useState<'txt' | 'REM'>('txt');
  const [downloadingRemessaId, setDownloadingRemessaId] = useState<number | null>(null);
  const [downloadingRetornoId, setDownloadingRetornoId] = useState<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { gerarRemessaMutation, importarRetornoMutation } = useCNAB();
  const { listQuery } = useBoletos({ status: 'aberto' }); // Apenas boletos abertos (pendentes)
  const { data: empresa } = useQuery({
    queryKey: ['empresa'],
    queryFn: empresaService.getDadosEmpresa,
  });

  // Histórico de remessas e retornos
  const { data: remessasHistorico = [], refetch: refetchRemessas } = useQuery({
    queryKey: ['cnab-remessas-historico'],
    queryFn: () => cnabService.listarRemessas(10),
  });

  const { data: retornosHistorico = [], refetch: refetchRetornos } = useQuery({
    queryKey: ['cnab-retornos-historico'],
    queryFn: () => cnabService.listarRetornos(100),
  });

  // Filtrar apenas boletos SEM remessa (numero_remessa vazio)
  const todosBoletos = (listQuery.data || []).filter(b => !b.numero_remessa);
  
  // Aplicar filtro de data - mostra vazio se não houver datas
  const boletos = (dataInicial || dataFinal)
    ? todosBoletos.filter(boleto => {
        const dataVencimento = boleto.data_vencimento;
        
        // Se data_inicial foi fornecida, boleto deve estar >= data_inicial
        if (dataInicial && dataVencimento < dataInicial) {
          return false;
        }
        
        // Se data_final foi fornecida, boleto deve estar <= data_final
        if (dataFinal && dataVencimento > dataFinal) {
          return false;
        }
        
        return true;
      })
    : [];

  const isLoading = listQuery.isLoading;

  // Verificar se dados da empresa estão configurados
  const dadosEmpresaConfigurados = empresa &&
    empresa.tipo_inscricao && 
    empresa.numero_inscricao && 
    empresa.nome_empresa;

  const handleToggleBoleto = (boletoId: number) => {
    setSelectedBoletos((prev) => {
      const newSelection = prev.includes(boletoId)
        ? prev.filter((id) => id !== boletoId)
        : [...prev, boletoId];
      return newSelection;
    });
  };

  const handleApplyFilter = () => {
    // Validar datas
    if (dataInicial && dataFinal && dataInicial > dataFinal) {
      notificationService.error(
        'Datas inválidas',
        'A data inicial deve ser anterior ou igual à data final.'
      );
      return;
    }

    // Limpar seleção anterior se o filtro mudou
    setSelectedBoletos([]);
    
    notificationService.info(
      'Filtro aplicado',
      `${boletos.length} boleto(s) encontrado(s) no período`
    );
  };

  const handleClearFilter = () => {
    setDataInicial('');
    setDataFinal('');
    setSelectedBoletos([]);
  };

  const handleSelectAll = () => {
    if (selectedBoletos.length === boletos.length) {
      setSelectedBoletos([]);
    } else {
      setSelectedBoletos(boletos.map((b) => b.id));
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

  // Inicializar nome do arquivo quando o modal abre
  useEffect(() => {
    if (isRemessaModalOpen && !nomeArquivo) {
      setNomeArquivo(gerarNomeArquivoPadrao());
    }
  }, [isRemessaModalOpen]); // eslint-disable-line react-hooks/exhaustive-deps

  // Atualizar extensão no nome do arquivo quando a extensão mudar
  useEffect(() => {
    if (nomeArquivo && isRemessaModalOpen) {
      // Remove a extensão atual e adiciona a nova
      const nomeSemExtensao = nomeArquivo.replace(/\.(txt|REM)$/i, '');
      const novaExtensao = extensaoArquivo === 'REM' ? 'REM' : 'txt';
      setNomeArquivo(`${nomeSemExtensao}.${novaExtensao}`);
    }
  }, [extensaoArquivo]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleGerarRemessa = async () => {
    // Validação 1: Seleção de boletos obrigatória
    if (selectedBoletos.length === 0) {
      notificationService.error('Seleção vazia', 'Selecione pelo menos um boleto para gerar a remessa.');
      return;
    }

    // Validação 2: Quantidade máxima de boletos (10.000)
    if (selectedBoletos.length > 10000) {
      notificationService.error(
        'Limite excedido',
        'Máximo de 10.000 boletos por remessa. Selecione menos boletos.'
      );
      return;
    }

    // Validação 3: Datas (data inicial < data final)
    if (dataInicial && dataFinal && dataInicial > dataFinal) {
      notificationService.error(
        'Datas inválidas',
        'A data inicial deve ser anterior ou igual à data final.'
      );
      return;
    }

    // Validação 4: Formato do nome do arquivo
    if (nomeArquivo && nomeArquivo.trim()) {
      const nomeArquivoRegex = /^[a-zA-Z0-9._\-\s]{1,100}$/;
      if (!nomeArquivoRegex.test(nomeArquivo.trim())) {
        notificationService.error(
          'Nome de arquivo inválido',
          'O nome do arquivo deve conter apenas letras, números, pontos, hífens, underscores e espaços (máximo 100 caracteres).'
        );
        return;
      }
    }

    // Validação 5: Dados da empresa configurados
    if (!dadosEmpresaConfigurados) {
      notificationService.error(
        'Dados da empresa não configurados',
        'Configure os dados da empresa antes de gerar a remessa. Acesse a página "Dados da Empresa" para configurar.'
      );
      return;
    }

    try {
      console.log('[CNAB] ========== INICIANDO GERAÇÃO DE REMESSA ==========');
      console.log('[CNAB] Parâmetros:');
      console.log('[CNAB] - Boletos selecionados:', selectedBoletos.length, 'IDs:', selectedBoletos);
      console.log('[CNAB] - Banco código:', bancoCodigo);
      console.log('[CNAB] - Extensão:', extensaoArquivo);
      console.log('[CNAB] - Nome arquivo:', nomeArquivo);
      console.log('[CNAB] - Data inicial:', dataInicial);
      console.log('[CNAB] - Data final:', dataFinal);
      console.log('[CNAB] - Série títulos:', serieTitulos);

      const filePath = await downloadService.downloadRemessa(
        selectedBoletos,
        bancoCodigo,
        extensaoArquivo,
        nomeArquivo?.trim() || undefined,
        dataInicial?.trim() || undefined,
        dataFinal?.trim() || undefined,
        serieTitulos?.trim() || undefined
      );

      console.log('[CNAB] ✅ Remessa gerada com sucesso!');
      console.log('[CNAB] - Arquivo salvo em:', filePath);
      console.log('[CNAB] ==============================================');

      notificationService.success(
        'Remessa gerada e salva com sucesso!',
        `Arquivo salvo em: ${filePath}`
      );

      // Atualizar histórico de remessas
      refetchRemessas();

      setIsRemessaModalOpen(false);
      setSelectedBoletos([]);
      setBancoCodigo(undefined);
      setDataInicial('');
      setDataFinal('');
      setSerieTitulos('');
      setNomeArquivo('');
      setExtensaoArquivo('txt');
    } catch (error: any) {
      console.error('[CNAB] ❌ ERRO ao gerar remessa:');
      console.error('[CNAB] - Tipo de erro:', error?.name);
      console.error('[CNAB] - Mensagem:', error?.message);
      console.error('[CNAB] - Detalhes completos:', error);
      console.error('[CNAB] - Stack:', error?.stack);
      
      // Se o usuário cancelou o dialog de save, não mostra erro
      if (error.message === 'Operação cancelada pelo usuário') {
        console.log('[CNAB] - Operação cancelada pelo usuário');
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
      // Validar se arquivo foi selecionado
      if (!arquivoSelecionado) {
        notificationService.error('Arquivo não selecionado', 'Selecione um arquivo de retorno antes de processar.');
        return;
      }

      // Ler como ArrayBuffer
      const arrayBuffer = await arquivoSelecionado.arrayBuffer();
      const bytes = new Uint8Array(arrayBuffer);
      
      console.log('[CNAB FRONTEND] ArrayBuffer tem', bytes.length, 'bytes');
      
      // Verificar e pular UTF-8 BOM se presente (0xEF 0xBB 0xBF)
      let startIndex = 0;
      if (bytes.length >= 3 && bytes[0] === 0xEF && bytes[1] === 0xBB && bytes[2] === 0xBF) {
        console.log('[CNAB FRONTEND] ⚠️ UTF-8 BOM detectado no arrayBuffer, pulando 3 bytes iniciais...');
        startIndex = 3;
      }
      
      // Extrair bytes sem BOM
      const cleanBytes = bytes.slice(startIndex);
      console.log('[CNAB FRONTEND] Bytes após remover BOM:', cleanBytes.length);
      
      // Converter para Base64 para transmissão segura (evita problemas de encoding)
      let binary = '';
      for (let i = 0; i < cleanBytes.length; i++) {
        binary += String.fromCharCode(cleanBytes[i]);
      }
      const base64 = btoa(binary);
      
      console.log('[CNAB FRONTEND] Base64 length:', base64.length);
      console.log('[CNAB FRONTEND] Enviando em Base64 para o backend...');

      // Enviar o conteúdo em Base64 para o backend processar
      const response = await importarRetornoMutation.mutateAsync({
        arquivo_conteudo_base64: base64,
        arquivo_nome: arquivoSelecionado.name,
      });

      notificationService.success(
        '✓ Retorno processado com sucesso!',
        `${response.quantidadeBoletos} boletos processados\n` +
        `Confirmados: ${response.boletosConfirmados} | Liquidados: ${response.boletosLiquidados} | Após Baixa: ${response.boletosAposBaixa}\n` +
        `Baixados: ${response.boletosBaixados} | Em Carteira: ${response.boletosEmCarteira} | Rejeitados: ${response.boletosRejeitados}\n` +
        `Atualizados: ${response.atualizados} | Não encontrados: ${response.naoEncontrados}`
      );

      // Atualizar histórico de retornos
      refetchRetornos();

      setIsRetornoModalOpen(false);
      setArquivoSelecionado(null);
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

  const extrairNomeArquivo = (caminhoArquivo?: string | null): string => {
    if (!caminhoArquivo) {
      return 'Arquivo não informado';
    }

    const partes = caminhoArquivo.split(/[\\/]/);
    return partes[partes.length - 1] || caminhoArquivo;
  };

  const handleDownloadRemessaHistorico = async (remessa: RemessaHistorico) => {
    setDownloadingRemessaId(remessa.id);
    try {
      const { nomeArquivo, conteudo } = await cnabService.downloadRemessaHistorico(remessa.id);
      const filePath = await downloadService.salvarConteudoArquivo(conteudo, nomeArquivo);
      notificationService.success('Remessa baixada novamente com sucesso!', `Arquivo salvo em: ${filePath}`);
    } catch (error: any) {
      if (typeof error?.message === 'string' && error.message.toLowerCase().includes('cancelad')) {
        return;
      }

      let errorMessage = 'Não foi possível baixar esta remessa do histórico.';
      if (error?.response?.data?.message) {
        if (Array.isArray(error.response.data.message)) {
          errorMessage = error.response.data.message.join(', ');
        } else {
          errorMessage = error.response.data.message;
        }
      } else if (error?.message) {
        errorMessage = error.message;
      }

      notificationService.error('Remessa indisponível', errorMessage);
    } finally {
      setDownloadingRemessaId(null);
    }
  };

  const handleDownloadRetornoHistorico = async (retorno: RetornoHistorico) => {
    setDownloadingRetornoId(retorno.id);
    try {
      const { nomeArquivo, conteudo } = await cnabService.downloadRetornoHistorico(retorno.id);
      const filePath = await downloadService.salvarConteudoArquivo(conteudo, nomeArquivo);
      notificationService.success('Retorno baixado novamente com sucesso!', `Arquivo salvo em: ${filePath}`);
    } catch (error: any) {
      if (typeof error?.message === 'string' && error.message.toLowerCase().includes('cancelad')) {
        return;
      }

      let errorMessage = 'Não foi possível baixar este retorno do histórico.';
      if (error?.response?.data?.message) {
        if (Array.isArray(error.response.data.message)) {
          errorMessage = error.response.data.message.join(', ');
        } else {
          errorMessage = error.response.data.message;
        }
      } else if (error?.message) {
        errorMessage = error.message;
      }

      notificationService.error('Retorno indisponível', errorMessage);
    } finally {
      setDownloadingRetornoId(null);
    }
  };

  if (isLoading) {
    return (
      <div className="cnab-page cnab-loading">
        <LoadingSpinner message="Carregando CNAB..." />
      </div>
    );
  }

  return (
    <div className="cnab-page">
      <div className="page-header">
        <div className="page-header-content">
          <h1>CNAB</h1>
          <p>Gerenciamento de Remessas e Retornos CNAB 240 - Sicoob</p>
        </div>
      </div>

      <div className="cnab-container">
        <div className="cnab-sections">
        <div className="cnab-card">
          <h2>Remessas</h2>
          <p>Gere arquivos de remessa CNAB 240 no formato Sicoob para envio ao banco</p>
          <button
            className="btn-primary"
            onClick={() => setIsRemessaModalOpen(true)}
            disabled={isLoading}
            data-testid="nova-remessa-btn"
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
            data-testid="processar-retorno-btn"
          >
            Processar Retorno
          </button>
        </div>
        </div>

        {/* Histórico */}
        <div className="historico-section">
        <div className="historico-remessas">
          <h2>Histórico de Remessas</h2>
          {remessasHistorico.length === 0 ? (
            <div className="empty-state">Nenhuma remessa gerada ainda</div>
          ) : (
            <div className="historico-list">
              {remessasHistorico.map((remessa: RemessaHistorico) => (
                <div key={remessa.id} className="historico-item">
                  <div className="historico-header">
                    <div className="historico-title">
                      <strong>{remessa.numeroRemessa}</strong>
                      <span className={`status-badge-cnab status-cnab-${remessa.status}`}>
                        {remessa.status === 'pendente' && 'Pendente'}
                        {remessa.status === 'enviada' && 'Enviada'}
                        {remessa.status === 'processada' && 'Processada'}
                        {remessa.status === 'erro' && 'Erro'}
                      </span>
                    </div>
                    <div className="historico-date">{formatDate(remessa.dataGeracao)}</div>
                  </div>
                  <div className="historico-details">
                    <span>{remessa.quantidadeBoletos} boletos</span>
                    <span className="historico-value">{formatCurrency(remessa.valorTotal)}</span>
                  </div>
                  {remessa.observacoes && (
                    <div className="historico-observacoes">
                      <small>{remessa.observacoes}</small>
                    </div>
                  )}
                  <div className="historico-actions">
                    <button
                      type="button"
                      className="btn-secondary btn-sm"
                      onClick={() => handleDownloadRemessaHistorico(remessa)}
                      disabled={downloadingRemessaId === remessa.id}
                    >
                      {downloadingRemessaId === remessa.id ? 'Baixando...' : 'Baixar novamente'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="historico-retornos">
          <h2>Histórico de Retornos</h2>
          {retornosHistorico.length === 0 ? (
            <div className="empty-state">Nenhum retorno processado ainda</div>
          ) : (
            <div className="historico-list">
              {retornosHistorico.map((retorno: RetornoHistorico) => (
                <div key={retorno.id} className="historico-item">
                  <div className="historico-header">
                    <div className="historico-title">
                      <strong>{retorno.numeroRetorno}</strong>
                    </div>
                    <div className="historico-date">{formatDate(retorno.dataProcessamento)}</div>
                  </div>
                  <div className="historico-details">
                    <span>{retorno.quantidadeRegistros} registros</span>
                    <span className="historico-retorno-arquivo">
                      Arquivo: {extrairNomeArquivo(retorno.arquivoProcessado)}
                    </span>
                  </div>
                  <div className="historico-retorno-metricas">
                    <span className="historico-item-counter confirmado">
                      {retorno.quantidadeConfirmados ?? 0} confirmados
                    </span>
                    <span className="historico-item-counter aceitos">
                      {retorno.quantidadeAceitos ?? 0} liquidados
                    </span>
                    <span className="historico-item-counter apos-baixa">
                      {retorno.quantidadeAposBaixa ?? 0} após baixa
                    </span>
                    <span className="historico-item-counter baixados">
                      {retorno.quantidadeBaixados ?? 0} baixados
                    </span>
                    <span className="historico-item-counter em-carteira">
                      {retorno.quantidadeEmCarteira ?? 0} em carteira
                    </span>
                    <span className="historico-item-counter rejeitados">
                      {retorno.quantidadeRejeitados ?? 0} rejeitados
                    </span>
                    <span className="historico-item-counter atualizados">
                      {retorno.quantidadeAtualizados ?? 0} atualizados
                    </span>
                    <span className="historico-item-counter nao-encontrados">
                      {retorno.quantidadeNaoEncontrados ?? 0} não encontrados
                    </span>
                    <span className="historico-item-counter erros">
                      {retorno.quantidadeErros ?? 0} erros
                    </span>
                  </div>
                  {retorno.observacoes && (
                    <div className="historico-observacoes">
                      <small>{retorno.observacoes}</small>
                    </div>
                  )}
                  <div className="historico-actions">
                    <button
                      type="button"
                      className="btn-secondary btn-sm"
                      onClick={() => handleDownloadRetornoHistorico(retorno)}
                      disabled={downloadingRetornoId === retorno.id}
                    >
                      {downloadingRetornoId === retorno.id ? 'Baixando...' : 'Baixar novamente'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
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
        }}
        title="Gerar Remessa CNAB 240 (Sicoob)"
        size="large"
        onRequestClose={() => {
          setIsRemessaModalOpen(false);
          setSelectedBoletos([]);
          setBancoCodigo(undefined);
          setDataInicial('');
          setDataFinal('');
          setSerieTitulos('');
          setNomeArquivo('');
          setExtensaoArquivo('txt');
        }}
      >
        <div className="remessa-form">
          {/* Aviso sobre dados da empresa */}
          {!dadosEmpresaConfigurados && (
            <div className="alert-warning">
              <strong>Atenção:</strong> Os dados da empresa não estão configurados. 
              Configure os dados em <strong>"Dados da Empresa"</strong> antes de gerar a remessa.
            </div>
          )}

          {/* Nota sobre configuração do Sicoob */}
          <div className="alert-info">
            <strong>Informação:</strong> Configurações do Sicoob para geração da remessa:
            <ul>
              <li>Carteira: {empresa?.carteira || '1'}</li>
              <li>Cooperativa: {empresa?.codigo_cooperativa || '3042'}</li>
              <li>Código do Cliente: {empresa?.codigo_cliente || '0002317354'}</li>
              <li>Modalidade: {empresa?.modalidade || '01'}</li>
            </ul>
            <small>Configure em "Dados da Empresa" os valores</small>
          </div>

          <div className="form-section">
            <h3>Configurações da Remessa</h3>
            
            <div className="form-row">
              <div className="form-field">
                <label>
                  <p>Carteira / Banco para Emissão do Boleto</p>
                </label>
                <select
                  className='select-option'
                  value={bancoCodigo || 756}
                  onChange={(e) => {
                    const newValue = e.target.value ? parseInt(e.target.value) : 756;
                    setBancoCodigo(newValue);
                  }}
                >
                  <option value="756">756 - Banco Cooperativo do Brasil (Sicoob)</option>
                </select>
                <small>Banco configurado para geração de remessa</small>
              </div>

              <div className="form-field">
                <label>
                  <p>Tipos de Movimento Financeiro</p>
                </label>
                <select className='select-option' defaultValue="01">
                  <option value="01">GERAÇÃO DE MOVIMENTO - 01 - S</option>
                </select>
                <small>Tipo de movimento padrão para remessa</small>
              </div>
            </div>

            <div className="form-row">
              <div className="form-field">
                <label>
                  <p>Número da Remessa</p>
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
                  <p>Versão CNAB</p>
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
                  <p>Série dos Títulos</p>
                </label>
                <input
                  type="text"
                  value={serieTitulos}
                  onChange={(e) => {
                    setSerieTitulos(e.target.value);
                  }}
                  placeholder="Série dos títulos (opcional)"
                />
                <small>Série dos títulos para identificação</small>
              </div>

              <div className="form-field">
                <label>
                  <p>Extensão do Arquivo</p>
                </label>
                <select
                  value={extensaoArquivo}
                  onChange={(e) => {
                    const novaExtensao = e.target.value as 'txt' | 'REM';
                    setExtensaoArquivo(novaExtensao);
                    // Atualizar extensão no nome do arquivo se já houver um nome
                    if (nomeArquivo) {
                      const nomeSemExtensao = nomeArquivo.replace(/\.(txt|REM)$/i, '');
                      setNomeArquivo(`${nomeSemExtensao}.${novaExtensao === 'REM' ? 'REM' : 'txt'}`);
                    }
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
                  <p>Nome do Arquivo a ser gerado</p>
                </label>
                <input
                  type="text"
                  value={nomeArquivo}
                  onChange={(e) => {
                    setNomeArquivo(e.target.value);
                  }}
                  placeholder={extensaoArquivo === 'REM' ? 'CBR2017030201.REM' : 'CBR2017030201.txt'}
                />
                <small>Nome do arquivo a ser salvo (inclua extensão .{extensaoArquivo}). Caracteres especiais e path traversal são removidos automaticamente</small>
              </div>
            </div>

            <div className="form-row">
              <div className="form-field">
                <label>
                  <p>Tipo de Arquivo</p>
                </label>
                <select defaultValue="CNAB240" disabled>
                  <option value="CNAB240">CNAB 240</option>
                </select>
                <small>Tipo de arquivo padrão do sistema</small>
              </div>

              <div className="form-field">
                <label>
                  <p>Qtde. de Registros</p>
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
          {/* Aviso sobre datas obrigatórias */}
          <div style={{ padding: '12px', backgroundColor: '#fff3cd', border: '1px solid #ffeaa7', borderRadius: '4px', margin: '10px', color: '#856404' }}>
            <strong>⚠️ Atenção:</strong> Preencha as datas inicial e final para filtrar e selecionar os boletos da remessa.
          </div>
          {/* Layout em 2 colunas: Filtro à esquerda, Boletos à direita */}
          <div style={{ display: 'grid', gridTemplateColumns: '300px 1fr', gap: '20px', marginTop: '10px', paddingLeft: '10px' }}>
            {/* Coluna Esquerda - Filtros */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', padding: '16px', backgroundColor: '#f8f9fa', borderRadius: '6px', border: '1px solid #dee2e6', height: 'fit-content' }}>
              <div style={{ marginBottom: '8px' }}>
                <label style={{ display: 'block', fontSize: '11px', fontWeight: 600, color: '#2c3e50', marginBottom: '6px' }}>
                  Data Inicial
                </label>
                <input
                  type="date"
                  value={dataInicial}
                  onChange={(e) => setDataInicial(e.target.value)}
                  style={{ width: '100%', padding: '6px 8px', fontSize: '11px', height: '32px', borderRadius: '3px', border: '1px solid #dee2e6' }}
                  data-testid="remessa-data-inicial"
                />
                <small style={{ display: 'block', marginTop: '4px', color: '#7f8c8d' }}>Obrigatório</small>
              </div>

              <div style={{ marginBottom: '8px' }}>
                <label style={{ display: 'block', fontSize: '11px', fontWeight: 600, color: '#2c3e50', marginBottom: '6px' }}>
                  Data Final
                </label>
                <input
                  type="date"
                  value={dataFinal}
                  onChange={(e) => setDataFinal(e.target.value)}
                  style={{ width: '100%', padding: '6px 8px', fontSize: '11px', height: '32px', borderRadius: '3px', border: '1px solid #dee2e6' }}
                  data-testid="remessa-data-final"
                />
                <small style={{ display: 'block', marginTop: '4px', color: '#7f8c8d' }}>Obrigatório</small>
              </div>

              <div style={{ display: 'flex', gap: '6px', flexDirection: 'column' }}>
                <button
                  type="button"
                  className="btn-cancel"
                  onClick={handleApplyFilter}
                  disabled={!dataInicial && !dataFinal}
                  style={{ width: '100%' }}
                >
                  Filtrar
                </button>
                {(dataInicial || dataFinal) && (
                  <button
                    type="button"
                    className="btn-cancel"
                    onClick={handleClearFilter}
                    style={{ width: '100%', opacity: 0.8 }}
                  >
                    Limpar
                  </button>
                )}
              </div>

              <div style={{ padding: '8px', backgroundColor: '#e8f4f8', borderRadius: '3px', borderLeft: '3px solid #3498db' }}>
                <small style={{ color: '#2c3e50', fontWeight: 500 }}>
                  {(dataInicial || dataFinal) ? '✓ Filtro ativo' : '⏱️ Aguardando filtro'}
                </small>
              </div>
            </div>

            {/* Coluna Direita - Boletos */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '8px', borderBottom: '2px solid #dee2e6' }}>
                <h3 style={{ margin: 0, color: '#2c3e50', fontSize: '13px', fontWeight: 600 }}>Selecionar Boletos</h3>
                <button
                  type="button"
                  className="btn-secondary btn-sm"
                  onClick={handleSelectAll}
                >
                  {selectedBoletos.length === boletos.length ? 'Desmarcar Todos' : 'Selecionar Todos'}
                </button>
              </div>

              <p style={{ margin: '8px 0', fontSize: '11px', color: '#495057', fontWeight: 500 }}>
                {selectedBoletos.length} de {boletos.length} selecionados
                {selectedBoletos.length > 10000 && (
                  <span style={{ color: '#e74c3c', display: 'block', marginTop: '4px' }}>
                    ⚠️ Limite de 10.000 excedido
                  </span>
                )}
              </p>

              {/* Lista de boletos */}
              {isLoading ? (
                <LoadingSpinner message="Carregando..." size="small" />
              ) : boletos.length === 0 ? (
                <div style={{ padding: '40px 20px', textAlign: 'center', backgroundColor: '#f8f9fa', borderRadius: '6px' }}>
                  <p style={{ margin: '0 0 4px 0', fontSize: '12px', color: '#495057' }}>
                    {dataInicial || dataFinal ? 'Nenhum boleto neste período' : 'Nenhum boleto para exibir'}
                  </p>
                  <small style={{ color: '#7f8c8d' }}>
                    {dataInicial || dataFinal ? 'Ajuste as datas e tente novamente' : 'Preencha os filtros acima'}
                  </small>
                </div>
              ) : (
                <div style={{ maxHeight: '400px', overflowY: 'auto', border: '1px solid #dee2e6', borderRadius: '4px' }}>
                  {boletos.map((boleto) => (
                    <div
                      key={boleto.id}
                      className={`boleto-item ${selectedBoletos.includes(boleto.id) ? 'selected' : ''}`}
                      onClick={() => handleToggleBoleto(boleto.id)}
                      style={{ cursor: 'pointer', padding: '12px', borderBottom: '1px solid #f0f0f0', backgroundColor: selectedBoletos.includes(boleto.id) ? '#d4edda' : 'white' }}
                    >
                      <input
                        type="checkbox"
                        checked={selectedBoletos.includes(boleto.id)}
                        onChange={() => handleToggleBoleto(boleto.id)}
                        onClick={(e) => e.stopPropagation()}
                        style={{ marginRight: '8px', cursor: 'pointer' }}
                      />
                      <div style={{ display: 'inline-block', width: 'calc(100% - 28px)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                          <strong style={{ fontSize: '11px', color: '#2c3e50' }}>{boleto.numero_boleto}</strong>
                          <span style={{ fontSize: '11px', fontWeight: 600, color: '#27ae60' }}>{formatCurrency(boleto.valor_parcela)}</span>
                        </div>
                        <div style={{ fontSize: '10px', color: '#7f8c8d', display: 'flex', flexWrap: 'wrap', gap: '12px' }}>
                          <span>📅 {formatDate(boleto.data_vencimento)}</span>
                          <span>📦 Parc. {boleto.parcela}</span>
                          {boleto.nosso_numero && <span>🔢 {boleto.nosso_numero}</span>}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="form-actions-footer">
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
              data-testid="gerar-remessa-confirmar-btn"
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
        }}
        title="Importar Retorno CNAB 240 (Sicoob)"
        size="medium"
        onRequestClose={() => {
          setIsRetornoModalOpen(false);
        }}
      >
        <div className="retorno-form">
          <div className="form-section-cnab">
            <strong>Selecionar Arquivo de Retorno</strong>
            <label style={{ display: 'flex', width: '100%' }}>
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-end', width: '100%' }}>
                <input
                  type="text"
                  value={arquivoSelecionado?.name || ''}
                  readOnly
                  placeholder="Selecione o arquivo .txt ou .REM"
                  disabled={importarRetornoMutation.isPending}
                  style={{ flex: 1 }}
                />
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".txt,.REM,.ret"
                  style={{ display: 'none' }}
                  data-testid="cnab-retorno-input"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      setArquivoSelecionado(file);
                    }
                  }}
                />
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={importarRetornoMutation.isPending}
                  style={{ whiteSpace: 'nowrap' }}
                  data-testid="cnab-retorno-procurar-btn"
                >
                  Procurar
                </button>
              </div>
            </label>
            <small>
                Clique em "Procurar" para selecionar o arquivo de retorno CNAB 240 do Sicoob
              </small>
          </div>

          {arquivoSelecionado && (
            <div style={{ 
              padding: '0.75rem', 
              backgroundColor: '#d4edda', 
              border: '1px solid #c3e6cb', 
              borderRadius: '4px', 
              marginBottom: '1rem',
              color: '#155724'
            }}>
              <strong>✓ Arquivo selecionado:</strong>
              <div style={{ fontSize: '0.9rem', marginTop: '0.25rem', wordBreak: 'break-all' }}>
                {arquivoSelecionado.name}
              </div>
            </div>
          )}

          <div className="form-actions">
            <button
              type="button"
              className="btn-secondary"
              onClick={() => {
                setIsRetornoModalOpen(false);
                setArquivoSelecionado(null);
              }}
              disabled={importarRetornoMutation.isPending}
            >
              Cancelar
            </button>
            <button
              type="button"
              className="btn-primary"
              onClick={handleImportarRetorno}
              disabled={importarRetornoMutation.isPending || !arquivoSelecionado}
              data-testid="cnab-retorno-confirmar-btn"
            >
              {importarRetornoMutation.isPending ? 'Processando...' : 'Processar Retorno'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
