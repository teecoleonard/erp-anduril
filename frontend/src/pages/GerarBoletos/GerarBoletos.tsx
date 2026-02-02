import { useState, useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useBoletos } from '../../hooks/useBoletos';
import { useContratos } from '../../hooks/useContratos';
import { Boleto, Contrato } from '../../types';
import { formatCurrency } from '../../utils/formatters';
import { LoadingSpinner } from '../../components/LoadingSpinner/LoadingSpinner';
import { boletosService } from '../../services/boletos.service';
import { notificationService } from '../../services/notification.service';
import { useQueryClient } from '@tanstack/react-query';
import './GerarBoletos.css';

export const GerarBoletos = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  // Estados principais
  const [modoGeracao] = useState<'contrato' | 'mes-ano' | 'data'>('contrato');
  const [modoSelecaoContrato, setModoSelecaoContrato] = useState<'unico' | 'multiplos'>('unico');
  
  // Seleção de contratos
  const [contratoSelecionado, setContratoSelecionado] = useState<number | null>(null);
  const [contratosSelecionados, setContratosSelecionados] = useState<number[]>([]);
  
  // Mês/Ano
  
  // Intervalo de datas
  const [dataInicio, setDataInicio] = useState<string>('');
  const [dataFim, setDataFim] = useState<string>('');
  
  // Estados de boletos
  const [boletosContrato, setBoletosContrato] = useState<Boleto[]>([]);
  const [periodoInicio, setPeriodoInicio] = useState<string>('');
  const [periodoFim, setPeriodoFim] = useState<string>('');
  
  const [boletosMultiplosContratos, setBoletosMultiplosContratos] = useState<Boleto[]>([]);

  // Seleção de parcelas
  const [parcelasSelecionadas, setParcelasSelecionadas] = useState<number[]>([]);
  const [boletosContratoSelecionados, setBoletosContratoSelecionados] = useState<Set<string>>(new Set());
  
  // Múltiplos contratos - Períodos
  const [periodosDisponiveis, setPeriodosDisponiveis] = useState<Array<{ mes: number; ano: number; boletos: Boleto[] }>>([]);
  const [periodosSelecionados, setPeriodosSelecionados] = useState<Set<string>>(new Set());
  const [boletosParcelasSelecionadas, setBoletosParcelasSelecionadas] = useState<Set<string>>(new Set());
  const [anoSelecionado, setAnoSelecionado] = useState<number>(new Date().getFullYear());
  
  // Preview
  const [previewData, setPreviewData] = useState<{
    contratos: Contrato[];
    totalBoletos: number;
    valorTotal: number;
  }>({ contratos: [], totalBoletos: 0, valorTotal: 0 });
  
  const [isGerando, setIsGerando] = useState(false);
  const [filtrosAdicionaisExpandido, setFiltrosAdicionaisExpandido] = useState(false);
  
  // Dados
  const { listQuery: boletosQuery } = useBoletos({});
  const { listQuery: contratosQuery } = useContratos();
  
  const boletos = boletosQuery.data || [];
  const contratos = contratosQuery.data || [];
  const isLoading = contratosQuery.isLoading || boletosQuery.isLoading;

  // Função para converter data ISO string (YYYY-MM-DD) para Date sem problemas de timezone
  const parseDataISO = (dateString: string): Date => {
    const [ano, mes, dia] = dateString.split('-').map(Number);
    return new Date(ano, mes - 1, dia); // new Date(year, month (0-indexed), day)
  };
  
  const mesesComBoletos = new Set<number>();
  const anoAtual = new Date().getFullYear();
  boletos.forEach((boleto) => {
    const dataVenc = parseDataISO(boleto.data_vencimento);
    if (dataVenc.getFullYear() === anoAtual) {
      mesesComBoletos.add(dataVenc.getMonth() + 1);
    }
  });

  // Meses disponíveis (sem boletos)

  // Toggle contrato selecionado (múltiplos)
  const handleToggleContrato = (contratoId: number) => {
    setContratosSelecionados((prev) => {
      const jaSelecionado = prev.includes(contratoId);
      const novo = jaSelecionado
        ? prev.filter((id) => id !== contratoId)
        : [...prev, contratoId];
      // Resetar seleção de parcelas ao mudar contratos
      setParcelasSelecionadas([]);
      return novo;
    });
  };

  const toggleBoletoContratoSelecionado = (key: string) => {
    setBoletosContratoSelecionados((prev) => {
      const novo = new Set(prev);
      if (novo.has(key)) {
        novo.delete(key);
      } else {
        novo.add(key);
      }
      return novo;
    });
  };

  // Toggle período selecionado (múltiplos contratos)
  const togglePeriodoSelecionado = (mes: number, ano: number) => {
    const chave = `${mes}-${ano}`;
    setPeriodosSelecionados((prev) => {
      const novo = new Set(prev);
      if (novo.has(chave)) {
        novo.delete(chave);
      } else {
        novo.add(chave);
      }
      return novo;
    });
  };

  // Toggle parcela selecionada (múltiplos contratos)
  const toggleParcelaSelecionada = (boletoId: number) => {
    setBoletosParcelasSelecionadas((prev) => {
      const novo = new Set(prev);
      const chave = `${boletoId}`;
      if (novo.has(chave)) {
        novo.delete(chave);
      } else {
        novo.add(chave);
      }
      return novo;
    });
  };

  // Toggle todos os contratos
  const toggleTodosContratos = () => {
    if (contratosSelecionados.length === contratos.length) {
      // Se todos estão selecionados, desselecionar todos
      setContratosSelecionados([]);
      setPeriodosDisponiveis([]);
      setBoletosMultiplosContratos([]);
      setPeriodosSelecionados(new Set());
      setBoletosParcelasSelecionadas(new Set());
    } else {
      // Selecionar todos
      const todosIds = contratos.map(c => c.id);
      setContratosSelecionados(todosIds);
    }
  };

  // Função para calcular data de vencimento de uma parcela (retorna Date)
  const calcularDataVencimentoDate = (dataAssinatura: string, parcela: number, diaVencimento?: number): Date => {
    const [anoStr, mesStr, diaStr] = dataAssinatura.split('-');
    const anoBase = parseInt(anoStr, 10);
    const mesBase = parseInt(mesStr, 10) - 1; // 0-indexed
    // Se não foi fornecido dia_do_vencimento, usar o dia da assinatura (backwards compatibility)
    const dia = diaVencimento ?? parseInt(diaStr, 10);
    
    // Primeira parcela: próximo mês (mesBase + 1)
    // Segunda parcela: dois meses depois (mesBase + 2), etc
    const mesAlvo = mesBase + parcela;
    const mesFinal = mesAlvo % 12;
    const anoFinal = anoBase + Math.floor(mesAlvo / 12);
    
    // Criar a data usando o construtor (year, month, day) para evitar timezone
    const dataVencimento = new Date(anoFinal, mesFinal, 1);
    const ultimoDiaDoMes = new Date(anoFinal, mesFinal + 1, 0).getDate();
    const diaFinal = Math.min(dia, ultimoDiaDoMes);
    dataVencimento.setDate(diaFinal);
    
    return dataVencimento;
  };

  // Função para calcular data de vencimento de uma parcela (retorna string YYYY-MM-DD)
  const calcularDataVencimento = (dataAssinatura: string, parcela: number, diaVencimento?: number): string => {
    const dataDate = calcularDataVencimentoDate(dataAssinatura, parcela, diaVencimento);
    
    const ano = dataDate.getFullYear();
    const mes = String(dataDate.getMonth() + 1).padStart(2, '0');
    const diaFormatted = String(dataDate.getDate()).padStart(2, '0');
    
    return `${ano}-${mes}-${diaFormatted}`;
  };

  // Carregar boletos do contrato específico
  const carregarBoletosContrato = useCallback(async (contratoId: number) => {
    try {
      // Buscar o contrato
      const contrato = contratos.find(c => c.id === contratoId);
      if (!contrato) {
        setBoletosContrato([]);
        setPreviewData({ contratos: [], totalBoletos: 0, valorTotal: 0 });
        return;
      }
      
      // Buscar boletos já existentes
      const boletosExistentes = boletos.filter(b => b.contrato_id === contratoId);
      
      // Calcular quais boletos serão gerados dentro do período
      const boletosParaGerar: Boleto[] = [];
      const quantidadeParcelas = contrato.quantidade_parcelas || 0;
      
      // Converter filtros de data para objetos Date para comparação
      const dataInicio = periodoInicio ? new Date(periodoInicio) : null;
      const dataFim = periodoFim ? new Date(periodoFim) : null;
      
      for (let parcela = 1; parcela <= quantidadeParcelas; parcela++) {
        // Verificar se o boleto já existe
        const boletoExistente = boletosExistentes.find(b => b.parcela === parcela);
        
        // IMPORTANTE: Boletos já gerados (em qualquer status) não devem aparecer no filtro
        // Apenas mostrar boletos virtuais (não gerados) para permitir geração
        if (!boletoExistente) {
          // Se não existe boleto, criar um virtual para exibição
          const valorParcelaAtual = parcela === 1 
            ? (contrato.primeira_parcela ?? contrato.valor_parcela ?? 0)
            : (contrato.valor_parcela || 0);
          
          // Calcular a data de vencimento usando a função que evita timezone
          const dataVencDate = calcularDataVencimentoDate(contrato.data_assinatura, parcela, contrato.dia_do_vencimento);
          const dataVencCalculada = calcularDataVencimento(contrato.data_assinatura, parcela, contrato.dia_do_vencimento);
          
          // Aplicar filtro de datas
          let incluir = true;
          if (dataInicio && dataVencDate < dataInicio) {
            incluir = false;
          }
          if (dataFim && dataVencDate > dataFim) {
            incluir = false;
          }
          
          if (incluir) {
            boletosParaGerar.push({
              id: -(contrato.id * 100000 + parcela), // ID único para virtual boleto (negativo)
              contrato_id: contratoId,
              cliente_id: contrato.cliente_id,
              numero_boleto: `VIRT-${contrato.id}-${parcela}`, // Mesmo formato do múltiplo
              parcela,
              valor_parcela: valorParcelaAtual,
              data_vencimento: dataVencCalculada,
              status: 'aberto' as const,
              created_at: '',
              updated_at: '',
            } as Boleto);
          }
        }
      }
      
      // Ordenar por parcela
      boletosParaGerar.sort((a, b) => a.parcela - b.parcela);
      
      console.log('✅ BOLETOS CARREGADOS EM GERARBOLETOS:', boletosParaGerar.length, 'parcelas');
      console.log('boletosParaGerar:', boletosParaGerar);
      
      // Calcular valor total
      let valorTotal = 0;
      for (const boleto of boletosParaGerar) {
        valorTotal += parseFloat(boleto.valor_parcela?.toString() || '0');
      }
      
      setBoletosContrato(boletosParaGerar);
      
      // Atualizar preview com dados do contrato único
      setPreviewData({
        contratos: [contrato],
        totalBoletos: boletosParaGerar.length,
        valorTotal: valorTotal
      });
    } catch (errorObj) {
      console.error('Erro ao carregar boletos do contrato:', errorObj);
      setBoletosContrato([]);
      setPreviewData({ contratos: [], totalBoletos: 0, valorTotal: 0 });
    }
  }, [contratos, boletos, periodoInicio, periodoFim]);

  // Carregar períodos disponíveis de múltiplos contratos
  const carregarPeriodsMultiplosContratos = useCallback(
    async (contratoIds: number[]) => {
      try {
        const contratosSelec = contratos.filter(c => contratoIds.includes(c.id));
        if (!contratosSelec.length) {
          setPeriodosDisponiveis([]);
          setBoletosMultiplosContratos([]);
          setPeriodosSelecionados(new Set());
          setBoletosParcelasSelecionadas(new Set());
          return;
        }
        
        // Agrupar apenas boletos NÃO gerados (virtuais) por mês/ano
        // IMPORTANTE: Boletos já gerados não devem aparecer no filtro de seleção!
        const periodosMap = new Map<string, Boleto[]>();
        
        // Para cada contrato selecionado
        contratosSelec.forEach(contrato => {
          const quantidadeParcelas = contrato.quantidade_parcelas || 0;
          
          // Calcular todas as parcelas deste contrato
          for (let parcela = 1; parcela <= quantidadeParcelas; parcela++) {
            // Verificar se já existe boleto em banco (qualquer status)
            const boletoExistente = boletos.find(
              b => b.contrato_id === contrato.id && b.parcela === parcela
            );
            
            // Se NÃO existe boleto, criar virtual para exibição
            // Se existe boleto (gerado ou não), NÃO mostrar na lista de seleção
            if (!boletoExistente) {
              // Calcular data de vencimento para parcela não criada (usando dia_do_vencimento do contrato)
              const dataVenc = calcularDataVencimento(contrato.data_assinatura, parcela, contrato.dia_do_vencimento);
              const mes = dataVenc.split('-')[1] ? parseInt(dataVenc.split('-')[1], 10) : 1;
              const ano = dataVenc.split('-')[0] ? parseInt(dataVenc.split('-')[0], 10) : 2026;
              const chave = `${mes}-${ano}`;
              
              // Criar boleto virtual para exibição
              // Gerar ID único: -(contrato_id * 100000 + parcela) para garantir unicidade
              const boletoVirtual: Boleto = {
                id: -(contrato.id * 100000 + parcela),
                contrato_id: contrato.id,
                cliente_id: contrato.cliente_id,
                numero_boleto: `VIRT-${contrato.id}-${parcela}`,
                parcela: parcela,
                status: 'aberto',
                data_vencimento: dataVenc, // dataVenc já é string YYYY-MM-DD
                valor_parcela: contrato.valor_parcela || 0,
                created_at: '',
                updated_at: ''
              };
              
              if (!periodosMap.has(chave)) {
                periodosMap.set(chave, []);
              }
              periodosMap.get(chave)!.push(boletoVirtual);
            }
            // Se existe boleto (em qualquer status), simplesmente ignorar - não adicionar à lista
          }
        });
        
        // Converter map para array ordenado
        const periodos = Array.from(periodosMap.entries())
          .sort((a, b) => {
            const [mesA, anoA] = a[0].split('-').map(Number);
            const [mesB, anoB] = b[0].split('-').map(Number);
            if (anoA !== anoB) return anoA - anoB;
            return mesA - mesB;
          })
          .map(([chave, boletosDoMes]) => {
            const [mes, ano] = chave.split('-').map(Number);
            return { mes, ano, boletos: boletosDoMes };
          });
        
        setPeriodosDisponiveis(periodos);
        setPeriodosSelecionados(new Set());
        setBoletosParcelasSelecionadas(new Set());
        setBoletosMultiplosContratos([]);
      } catch (error) {
        console.error('Erro ao carregar períodos de múltiplos contratos:', error);
        setPeriodosDisponiveis([]);
      }
    },
    [contratos, boletos]
  );
  
  // Efeito: Atualizar preview quando filtros de data mudam
  useEffect(() => {
    if (modoGeracao === 'contrato') {
      if (modoSelecaoContrato === 'unico' && contratoSelecionado) {
        carregarBoletosContrato(contratoSelecionado);
      } else if (modoSelecaoContrato === 'multiplos' && contratosSelecionados.length > 0) {
        carregarPeriodsMultiplosContratos(contratosSelecionados);
      }
    }
  }, [modoSelecaoContrato, contratoSelecionado, contratosSelecionados, carregarBoletosContrato, carregarPeriodsMultiplosContratos, modoGeracao]);

  // Gerar boletos
  const handleGerarBoletos = async () => {
    try {
      setIsGerando(true);
      const filtros: any = {};

      if (modoGeracao === 'contrato') {
        if (modoSelecaoContrato === 'unico') {
          if (!contratoSelecionado) {
            notificationService.error('Validação', 'Selecione um contrato');
            setIsGerando(false);
            return;
          }
          
          // Verificar se há parcelas selecionadas
          if (boletosContratoSelecionados.size > 0) {
            const parcelasSelecionadas = Array.from(boletosContratoSelecionados)
              .map(key => parseInt(key.split('-')[1]))
              .filter(p => !isNaN(p));
            
            console.log('✅ Parcelas Selecionadas (extraídas):', parcelasSelecionadas);
            
            filtros.contrato_id = contratoSelecionado;
            filtros.parcelas = parcelasSelecionadas;
            
            console.log('📤 FILTROS QUE SERÃO ENVIADOS:', JSON.stringify(filtros, null, 2));
          } else {
            notificationService.error('Validação', 'Selecione pelo menos uma parcela para gerar');
            setIsGerando(false);
            return;
          }
          
          if (periodoInicio) filtros.data_vencimento_inicio = periodoInicio;
          if (periodoFim) filtros.data_vencimento_fim = periodoFim;
        } else {
          if (!contratosSelecionados.length) {
            notificationService.error('Validação', 'Selecione pelo menos um contrato');
            setIsGerando(false);
            return;
          }
          
          // Verificar se há períodos selecionados em múltiplos contratos
          if (periodosSelecionados.size === 0) {
            notificationService.error('Validação', 'Selecione pelo menos um período para gerar');
            setIsGerando(false);
            return;
          }

          // Gerar boletos para cada contrato selecionado
          let totalGerados = 0;
          for (const contratoId of contratosSelecionados) {
            // Obter as parcelas do contrato que caem nos períodos selecionados
            const contrato = contratos.find(c => c.id === contratoId);
            if (!contrato) continue;

            const parcelasDoContrato: number[] = [];
            const quantidadeParcelas = contrato.quantidade_parcelas || 0;

            for (let parcela = 1; parcela <= quantidadeParcelas; parcela++) {
              const dataVenc = calcularDataVencimentoDate(contrato.data_assinatura, parcela, contrato.dia_do_vencimento);
              const mes = dataVenc.getMonth() + 1;
              const ano = dataVenc.getFullYear();
              const chave = `${mes}-${ano}`;

              if (periodosSelecionados.has(chave)) {
                parcelasDoContrato.push(parcela);
              }
            }

            // Se houver parcelas, enviar para gerar
            if (parcelasDoContrato.length > 0) {
              try {
                const resultado = await boletosService.gerarBoletosManualmente({
                  contrato_id: contratoId,
                  parcelas: parcelasDoContrato
                });
                totalGerados += resultado.quantidadeGerados;
              } catch (error) {
                console.error(`Erro ao gerar boletos do contrato ${contratoId}:`, error);
              }
            }
          }

          notificationService.success('Boletos gerados com sucesso', `Total de ${totalGerados} boleto(s) foram criados`);
          queryClient.invalidateQueries({ queryKey: ['boletos'] });
          navigate('/boletos');
          return;
        }
      } else if (modoGeracao === 'data') {
        if (!dataInicio && !dataFim) {
          notificationService.error('Validação', 'Informe pelo menos uma data');
          setIsGerando(false);
          return;
        }
        if (dataInicio) filtros.data_vencimento_inicio = dataInicio;
        if (dataFim) filtros.data_vencimento_fim = dataFim;
      }

      const resultado = await boletosService.gerarBoletosManualmente(filtros);
      notificationService.success('Boletos gerados com sucesso', `Total de ${resultado.quantidadeGerados} boleto(s) foram criados`);
      
      queryClient.invalidateQueries({ queryKey: ['boletos'] });
      navigate('/boletos');
    } catch (errorObj: any) {
      const errorMessage = errorObj?.response?.data?.message || 'Erro ao gerar boletos';
      notificationService.error('Erro ao gerar boletos', errorMessage);
    } finally {
      setIsGerando(false);
    }
  };

  if (isLoading) {
    return (
      <div className="gerar-boletos-page">
        <LoadingSpinner message="Carregando dados..." />
      </div>
    );
  }

  return (
    <div className="gerar-boletos-page-wrapper">
      {/* HEADER GLOBAL */}
      <div className="gerar-boletos-header-global">
        <h1>GERAR BOLETOS</h1>
        <div className="header-actions">
          <button
            className="btn-gerar-header"
            onClick={handleGerarBoletos}
            disabled={isGerando || (modoSelecaoContrato === 'unico' ? previewData.contratos.length === 0 : boletosParcelasSelecionadas.size === 0)}
          >
            {isGerando ? 'Gerando...' : 'Gerar'}
          </button>
          <button
            className="btn-cancel"
            onClick={() => navigate('/boletos')}
          >
            Voltar
          </button>
        </div>
      </div>

      {/* MAIN CONTAINER */}
      <div className={`gerar-boletos-page ${modoSelecaoContrato === 'multiplos' ? 'multiplos-mode' : ''}`}>
        {/* SIDEBAR - FILTROS */}
        <div className="gerar-boletos-sidebar">
          {/* ETAPA 1: Seleção de Contrato */}
          <div className="filtros-etapa">
            <h4>Contrato</h4>
            
            <div className="selection-mode">
              <label className="radio-item">
                <input
                  type="radio"
                  name="selecao-contrato"
                  value="unico"
                  checked={modoSelecaoContrato === 'unico'}
                  onChange={() => {
                    setModoSelecaoContrato('unico');
                    setContratoSelecionado(null);
                    setContratosSelecionados([]);
                    setPreviewData({ contratos: [], totalBoletos: 0, valorTotal: 0 });
                  }}
                />
                <span>Um contrato</span>
              </label>
              <label className="radio-item">
                <input
                  type="radio"
                  name="selecao-contrato"
                  value="multiplos"
                  checked={modoSelecaoContrato === 'multiplos'}
                  onChange={() => {
                    setModoSelecaoContrato('multiplos');
                    setContratoSelecionado(null);
                    setContratosSelecionados([]);
                    setPreviewData({ contratos: [], totalBoletos: 0, valorTotal: 0 });
                  }}
                />
                <span>Múltiplos contratos</span>
              </label>
            </div>

            {/* Um Contrato */}
            {modoSelecaoContrato === 'unico' && (
              <>
                <select
                  value={contratoSelecionado || ''}
                  onChange={(e) => {
                    const id = e.target.value ? parseInt(e.target.value) : null;
                    setContratoSelecionado(id);
                    if (id) carregarBoletosContrato(id);
                    setPeriodoInicio('');
                    setPeriodoFim('');
                  }}
                  className="form-select"
                >
                  <option value="">-- Selecione um contrato --</option>
                  {contratos.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.numero_contrato} - {c.cliente_nome}
                    </option>
                  ))}
                </select>                
              </>
            )}

            {/* Múltiplos Contratos */}
            {modoSelecaoContrato === 'multiplos' && (
              <>
                {/* Selecionar Todos */}
                {contratos.length > 0 && (
                  <label className="checkbox-item checkbox-item-selecao-todos">
                    <input
                      type="checkbox"
                      checked={contratosSelecionados.length === contratos.length && contratos.length > 0}
                      onChange={toggleTodosContratos}
                    />
                    <span>Selecionar Todos</span>
                  </label>
                )}

                <div className="contratos-list">
                  {contratos.length === 0 ? (
                    <p className="empty-message">Nenhum contrato disponível</p>
                  ) : (
                    contratos.map((contrato) => (
                      <label key={contrato.id} className="checkbox-item">
                        <input
                          type="checkbox"
                          checked={contratosSelecionados.includes(contrato.id)}
                          onChange={() => handleToggleContrato(contrato.id)}
                        />
                        <span>{contrato.numero_contrato} - {contrato.cliente_nome}</span>
                      </label>
                    ))
                  )}
                </div>

                {contratosSelecionados.length > 0 && (
                  <div className="filtros-relacionados">
                    <p className="info-message">{periodosDisponiveis.length} período(s) encontrado(s) • {periodosDisponiveis.reduce((acc, p) => acc + p.boletos.length, 0)} parcelas disponíveis</p>
                  </div>
                )}
              </>
            )}
          </div>

          {/* ETAPA 2: Filtros Adicionais (apenas para contrato único) */}
          {contratoSelecionado && modoSelecaoContrato === 'unico' && (
            <div className="filtros-adicionais">
              <button
                className="filtros-adicionais-header"
                onClick={() => setFiltrosAdicionaisExpandido(!filtrosAdicionaisExpandido)}
              >
                <h4>Filtros Adicionais</h4>
                <span className={`expandir-icon ${filtrosAdicionaisExpandido ? 'expandido' : ''}`}>▼</span>
              </button>

              {filtrosAdicionaisExpandido && (
                <div className="filtros-adicionais-content">
                  {/* Período (opcional) */}
                  <div className="filtro-bloco">
                    <div className="form-group">
                      <label>Início:</label>
                      <input
                        type="date"
                        value={periodoInicio}
                        onChange={(e) => {
                          setPeriodoInicio(e.target.value);
                          if (contratoSelecionado) {
                            carregarBoletosContrato(contratoSelecionado);
                          }
                        }}
                        className="form-input"
                        placeholder="dd/mm/aaaa"
                      />
                    </div>
                    <div className="form-group">
                      <label>Fim:</label>
                      <input
                        type="date"
                        value={periodoFim}
                        onChange={(e) => {
                          setPeriodoFim(e.target.value);
                          if (contratoSelecionado) {
                            carregarBoletosContrato(contratoSelecionado);
                          }
                        }}
                        className="form-input"
                        placeholder="dd/mm/aaaa"
                      />
                    </div>
                  </div>

                  {/* Intervalo de Datas */}
                  <div className="filtro-bloco">
                    <span>Intervalo de Datas</span>
                    <div className="form-group">
                      <label>Início:</label>
                      <input
                        type="date"
                        value={dataInicio}
                        onChange={(e) => setDataInicio(e.target.value)}
                        className="form-input"
                        placeholder="dd/mm/aaaa"
                      />
                    </div>

                    <div className="form-group">
                      <label>Fim:</label>
                      <input
                        type="date"
                        value={dataFim}
                        onChange={(e) => setDataFim(e.target.value)}
                        className="form-input"
                        placeholder="dd/mm/aaaa"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}


        </div>

        {/* SEÇÃO CENTRAL - PERÍODOS (apenas para múltiplos contratos) */}
        {modoSelecaoContrato === 'multiplos' && contratosSelecionados.length > 0 && (
          <div className="gerar-boletos-center">
            <div className="etapa-header">
              <div className="etapa-titulo">Selecionar Períodos</div>
              <div className="etapa-info">{periodosSelecionados.size} período(s) selecionado(s)</div>
            </div>

            {periodosDisponiveis.length > 0 ? (
              <div className="periodos-container">
                {/* Seletor de Ano */}
                <div className="periodos-ano-selector">
                  <label>Ano:</label>
                  <input
                    type="number"
                    value={anoSelecionado}
                    onChange={(e) => setAnoSelecionado(parseInt(e.target.value))}
                    className="periodos-ano-input"
                    min="2020"
                    max="2030"
                  />
                </div>

                {/* Grid de 12 Meses */}
                <div className="periodos-grid">
                  {['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'].map((mesNome, mesIndex) => {
                    const mes = mesIndex + 1;
                    const chave = `${mes}-${anoSelecionado}`;
                    const isSelected = periodosSelecionados.has(chave);
                    
                    // Verificar se existe boleto para este mês/ano
                    const temBoletos = periodosDisponiveis.some(p => p.mes === mes && p.ano === anoSelecionado);

                    return (
                      <div
                        key={chave}
                        className={`periodo-cell ${isSelected ? 'selected' : ''} ${!temBoletos ? 'unavailable' : ''}`}
                        onClick={() => {
                          if (temBoletos) {
                            togglePeriodoSelecionado(mes, anoSelecionado);
                          }
                        }}
                        title={temBoletos ? `Clique para selecionar ${mesNome}/${anoSelecionado}` : 'Sem boletos neste mês'}
                      >
                        <div className="periodo-cell-mes">{mesNome}</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="periodos-empty-state">
                <p>Nenhum período com boletos disponível</p>
              </div>
            )}
          </div>
        )}

        {/* SEÇÃO DIREITA - PREVIEW (apenas para múltiplos contratos) */}
        {modoSelecaoContrato === 'multiplos' && contratosSelecionados.length > 0 && (
          <div className="gerar-boletos-preview">
            <div className="etapa-header">
              <div className="etapa-titulo">Resumo & Parcelas</div>
            </div>

            <div className="preview-cards">
              <div className="preview-card">
                <div className="preview-card-label">Contratos</div>
                <div className="preview-card-value">{contratosSelecionados.length}</div>
              </div>
              <div className="preview-card">
                <div className="preview-card-label">Períodos</div>
                <div className="preview-card-value">{periodosSelecionados.size}</div>
              </div>
              <div className="preview-card">
                <div className="preview-card-label">Parcelas</div>
                <div className="preview-card-value">{boletosParcelasSelecionadas.size}</div>
              </div>
              <div className="preview-card">
                <div className="preview-card-label">Total</div>
                <div className="preview-card-value">
                  {formatCurrency(
                    Array.from(boletosParcelasSelecionadas).reduce((acc, boletoId) => {
                      const boleto = periodosDisponiveis
                        .flatMap(p => p.boletos)
                        .find(b => b.id === parseInt(boletoId));
                      return acc + (boleto ? parseFloat(boleto.valor_parcela?.toString() || '0') : 0);
                    }, 0)
                  )}
                </div>
              </div>
            </div>

            <div className="parcelas-preview-list">
              {periodosSelecionados.size > 0 ? (
                <>
                  {/* Seleção geral */}
                  {(() => {
                    const boletosDosPeriodos = periodosDisponiveis
                      .filter(p => periodosSelecionados.has(`${p.mes}-${p.ano}`))
                      .flatMap(p => p.boletos);
                    
                    const todosChecados = boletosDosPeriodos.length > 0 && 
                      boletosDosPeriodos.every(b => boletosParcelasSelecionadas.has(`${b.id}`));
                    
                    return boletosDosPeriodos.length > 0 ? (
                      <div className="selecao-geral-header">
                        <input
                          type="checkbox"
                          checked={todosChecados}
                          onChange={(e) => {
                            if (e.target.checked) {
                              // Selecionar todos
                              const novaSelecao = new Set(boletosParcelasSelecionadas);
                              boletosDosPeriodos.forEach(b => {
                                novaSelecao.add(`${b.id}`);
                              });
                              setBoletosParcelasSelecionadas(novaSelecao);
                            } else {
                              // Desselecionar todos
                              setBoletosParcelasSelecionadas(new Set());
                            }
                          }}
                          className="selecao-geral-checkbox"
                        />
                        <span 
                          onClick={() => {
                            const todosChecados = boletosDosPeriodos.length > 0 && 
                              boletosDosPeriodos.every(b => boletosParcelasSelecionadas.has(`${b.id}`));
                            if (todosChecados) {
                              // Desselecionar todos
                              setBoletosParcelasSelecionadas(new Set());
                            } else {
                              // Selecionar todos
                              const novaSelecao = new Set(boletosParcelasSelecionadas);
                              boletosDosPeriodos.forEach(b => {
                                novaSelecao.add(`${b.id}`);
                              });
                              setBoletosParcelasSelecionadas(novaSelecao);
                            }
                          }}
                          className="selecao-geral-label"
                        >
                          Selecionar Todas ({boletosParcelasSelecionadas.size} de {boletosDosPeriodos.length})
                        </span>
                        <button
                          onClick={() => {
                            setBoletosParcelasSelecionadas(new Set());
                          }}
                          className="btn-cancel-small"
                          title="Limpar seleção de parcelas"
                        >
                          Limpar Filtro
                        </button>
                      </div>
                    ) : null;
                  })()}

                  {/* Lista de parcelas */}
                  {periodosDisponiveis
                    .filter(p => periodosSelecionados.has(`${p.mes}-${p.ano}`))
                    .flatMap(p => p.boletos.map(b => ({ boleto: b, periodo: p })))
                    .map(({ boleto, periodo }) => {
                    const isSelected = boletosParcelasSelecionadas.has(`${boleto.id}`);
                    const contrato = contratos.find(c => c.id === boleto.contrato_id);
                    const dataBrasileiraVenc = parseDataISO(boleto.data_vencimento).toLocaleDateString('pt-BR', {
                      day: '2-digit',
                      month: '2-digit',
                      year: 'numeric'
                    });
                    const meses = [
                      'Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun',
                      'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'
                    ];
                    const mesNome = meses[periodo.mes - 1];

                    return (
                      <div
                        key={boleto.id}
                        className={`parcela-preview-item ${isSelected ? 'selected' : ''}`}
                        onClick={() => toggleParcelaSelecionada(boleto.id)}
                      >
                        <div className="parcela-wrapper">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleParcelaSelecionada(boleto.id)}
                            className="parcela-checkbox"
                          />
                          <div className="parcela-content">
                            {/* Linha 1: Boleto | Contrato | Período */}
                            <div className="parcela-info-line">
                              <div className="parcela-boleto-id">
                                Boleto #{boleto.numero_boleto || `P${boleto.parcela}`}
                              </div>
                              <div className="parcela-separator"></div>
                              <div className="parcela-contrato">
                                {contrato?.numero_contrato || 'N/A'}
                              </div>
                              <div className="parcela-separator"></div>
                              <div className="parcela-periodo">
                                {mesNome}/{periodo.ano}
                              </div>
                            </div>

                            {/* Linha 2: Vencimento */}
                            <div className="parcela-vencimento-line">
                              <div className="parcela-vencimento-label">
                                Vencimento :
                              </div>
                              <div className="parcela-vencimento-value">
                                {dataBrasileiraVenc}
                              </div>
                            </div>

                            {/* Linha 3: Valor */}
                            <div className="parcela-valor">
                              Valor: {formatCurrency(boleto.valor_parcela)}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </>
              ) : (
                <p className="empty-message">Selecione um período para ver as parcelas</p>
              )}
            </div>
          </div>
        )}

        {/* MAIN - PREVIEW (apenas para contrato único) */}
        {!(modoSelecaoContrato === 'multiplos' && contratosSelecionados.length > 0) && (
        <div className="gerar-boletos-main">
          <div className="etapa-header">
            <div className="etapa-titulo">Resumo & Parcelas</div>
          </div>
              <div className="preview-section">
                {previewData.contratos.length > 0 && (
                  <>
                    <div className="preview-cards">
                      <div className="preview-card">
                        <div className="preview-card-label">Contratos</div>
                        <div className="preview-card-value">{previewData.contratos.length}</div>
                      </div>

                      <div className="preview-card">
                        <div className="preview-card-label">Selecionadas</div>
                        <div className="preview-card-value">{boletosContratoSelecionados.size}</div>
                      </div>

                      <div className="preview-card">
                        <div className="preview-card-label">Valor Total</div>
                        <div className="preview-card-value">
                          {formatCurrency(
                            boletosContrato
                              .filter(b => boletosContratoSelecionados.has(`${contratoSelecionado}-${b.parcela}`))
                              .reduce((acc, b) => acc + parseFloat(b.valor_parcela?.toString() || '0'), 0)
                          )}
                        </div>
                      </div>

                      <div className="preview-card">
                        <div className="preview-card-label">Clientes</div>
                        <div className="preview-card-value">
                          {new Set(previewData.contratos.map(c => c.cliente_id)).size}
                        </div>
                      </div>
                    </div>

                    <div className="preview-list">
                      {/* Seleção geral */}
                      {boletosContrato.length > 0 && (
                        <div className="selecao-geral-header">
                          <input
                            type="checkbox"
                            checked={boletosContrato.length > 0 && boletosContrato.every(b => boletosContratoSelecionados.has(`${contratoSelecionado}-${b.parcela}`))}
                            onChange={(e) => {
                              if (e.target.checked) {
                                // Selecionar todos
                                const novaSelecao = new Set(boletosContratoSelecionados);
                                boletosContrato.forEach(b => {
                                  novaSelecao.add(`${contratoSelecionado}-${b.parcela}`);
                                });
                                setBoletosContratoSelecionados(novaSelecao);
                              } else {
                                // Desselecionar todos
                                setBoletosContratoSelecionados(new Set());
                              }
                            }}
                            className="selecao-geral-checkbox"
                          />
                          <span 
                            onClick={() => {
                              const todosChecados = boletosContrato.length > 0 && boletosContrato.every(b => boletosContratoSelecionados.has(`${contratoSelecionado}-${b.parcela}`));
                              if (todosChecados) {
                                // Desselecionar todos
                                setBoletosContratoSelecionados(new Set());
                              } else {
                                // Selecionar todos
                                const novaSelecao = new Set(boletosContratoSelecionados);
                                boletosContrato.forEach(b => {
                                  novaSelecao.add(`${contratoSelecionado}-${b.parcela}`);
                                });
                                setBoletosContratoSelecionados(novaSelecao);
                              }
                            }}
                            className="selecao-geral-label"
                          >
                            Selecionar Todas ({boletosContratoSelecionados.size} de {boletosContrato.length})
                          </span>
                          <button
                            onClick={() => {
                              setBoletosContratoSelecionados(new Set());
                              setPeriodoInicio('');
                              setPeriodoFim('');
                            }}
                            className="btn-cancel-small"
                            title="Limpar seleção de parcelas"
                          >
                            Limpar Filtro
                          </button>
                        </div>
                      )}
                      <div className="parcelas-container">
                        {modoSelecaoContrato === 'unico' && contratoSelecionado && boletosContrato.length > 0 && (
                          <>
                            {boletosContrato.map((boleto) => {
                              const boletoKey = `${contratoSelecionado}-${boleto.parcela}`;
                              const isSelected = boletosContratoSelecionados.has(boletoKey);
                              const dataVenc = boleto.data_vencimento ? parseDataISO(boleto.data_vencimento) : null;
                              const dia = dataVenc ? String(dataVenc.getDate()).padStart(2, '0') : '--';
                              const mes = dataVenc ? String(dataVenc.getMonth() + 1).padStart(2, '0') : '--';
                              const ano = dataVenc ? dataVenc.getFullYear() : '--';
                              const dataBrasileira = `${dia}/${mes}/${ano}`;
                              
                              return (
                                <div 
                                  key={boletoKey} 
                                  className={`parcela-item ${isSelected ? 'selected' : ''}`}
                                  onClick={() => toggleBoletoContratoSelecionado(boletoKey)}
                                >
                                  <div className="parcela-wrapper">
                                    <input 
                                      type="checkbox" 
                                      checked={isSelected}
                                      onChange={() => toggleBoletoContratoSelecionado(boletoKey)}
                                      className="parcela-checkbox"
                                    />
                                    <div className="parcela-content">
                                      {/* Linha 1: Boleto | Contrato | Período */}
                                      <div className="parcela-info-line">
                                        <div className="parcela-boleto-id">
                                          Boleto #{boleto.numero_boleto || `P${boleto.parcela}`}
                                        </div>
                                        <div className="parcela-separator"></div>
                                        <div className="parcela-contrato">
                                          {contratos.find(c => c.id === boleto.contrato_id)?.numero_contrato || 'N/A'}
                                        </div>
                                        <div className="parcela-separator"></div>
                                        <div className="parcela-periodo">
                                          {(() => {
                                            const meses = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
                                            const dataVencObj = parseDataISO(boleto.data_vencimento);
                                            const mesNome = meses[dataVencObj.getMonth()];
                                            const anoVenc = dataVencObj.getFullYear();
                                            return `${mesNome}/${anoVenc}`;
                                          })()}
                                        </div>
                                      </div>
                                      
                                      {/* Linha 2: Vencimento Previsto */}
                                      <div className="parcela-vencimento-line">
                                          <div className="parcela-vencimento-label">
                                              Vencimento Previsto :
                                          </div>
                                          <div className="parcela-vencimento-value">
                                              {dataBrasileira}
                                          </div>
                                      </div>
                                      
                                      {/* Linha 3: Valor */}
                                      <div className="parcela-valor">
                                        Valor: {formatCurrency(boleto.valor_parcela)}
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </>
                        )}
                        {(!boletosContrato || boletosContrato.length === 0) && contratoSelecionado && (
                          <p className="empty-message">Nenhuma parcela disponível para este contrato</p>
                        )}
                        {!contratoSelecionado && (
                          <p className="empty-message">Selecione um contrato para ver as parcelas</p>
                        )}

                        {modoSelecaoContrato === 'multiplos' && contratosSelecionados.length > 0 && (() => {
                          // Filtrar boletos do mês atual dos contratos selecionados
                          const hoje = new Date();
                          const mesAtual = hoje.getMonth();
                          const anoAtual = hoje.getFullYear();
                          
                          let boletosDoMesAtual = (boletosMultiplosContratos || [])
                            .filter(b => {
                              const dataVenc = parseDataISO(b.data_vencimento);
                              return dataVenc.getMonth() === mesAtual && dataVenc.getFullYear() === anoAtual;
                            });
                            
                            // Encontrar o dia de vencimento mais próximo
                            if (boletosDoMesAtual.length > 0) {
                              const diasVencimento = [...new Set(boletosDoMesAtual.map(b => parseDataISO(b.data_vencimento).getDate()))];
                              diasVencimento.sort((a, b) => a - b);
                              
                              // Pegar o primeiro dia que é >= hoje
                              const diaAtual = hoje.getDate();
                              let diaMaisProximo = diasVencimento[0];
                              
                              for (const dia of diasVencimento) {
                                if (dia >= diaAtual) {
                                  diaMaisProximo = dia;
                                  break;
                                }
                              }
                              
                              // Filtrar apenas boletos do dia mais próximo
                              boletosDoMesAtual = boletosDoMesAtual.filter(b => parseDataISO(b.data_vencimento).getDate() === diaMaisProximo);
                            }
                            
                            if (boletosDoMesAtual.length === 0) {
                              return <p className="empty-message">Nenhum boleto para vencer neste mês</p>;
                            }
                            
                            // Auto-selecionar todos os boletos do dia mais próximo
                            if (parcelasSelecionadas.length === 0 && boletosDoMesAtual.length > 0) {
                              setParcelasSelecionadas(boletosDoMesAtual.map((_, idx) => idx));
                            }
                            
                            return (
                              <>
                                {boletosDoMesAtual.map((boleto, idx) => {
                                  const contrato = contratos.find(c => c.id === boleto.contrato_id);
                                  const dataVencParsed = parseDataISO(boleto.data_vencimento);
                                  const dia = String(dataVencParsed.getDate()).padStart(2, '0');
                                  const mes = String(dataVencParsed.getMonth() + 1).padStart(2, '0');
                                  const ano = dataVencParsed.getFullYear();
                                  const dataBrasileira = `${dia}/${mes}/${ano}`;
                                  
                                  return (
                                    <div key={`${boleto.id}-${idx}`} className="parcela-item">
                                      <div className="parcela-info">
                                        <div className="parcela-numero">Parcela {boleto.parcela} • {dataBrasileira}</div>
                                        <div className="parcela-details">
                                          {contrato?.numero_contrato} - {formatCurrency(boleto.valor_parcela)}
                                        </div>
                                      </div>
                                    </div>
                                  );
                                })}
                              </>
                            );
                          })()}
                      </div>
                    </div>
                  </>
                )}

                {previewData.contratos.length === 0 && (
                  <div className="preview-empty">
                    <p>Selecione um contrato para visualizar o resumo</p>
                  </div>
                )}
              </div>
        </div>
        )}
      </div>
    </div>
  );
};
