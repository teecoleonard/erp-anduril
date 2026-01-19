import { useState, useEffect, useCallback } from 'react';
import { useBoletos } from '../../hooks/useBoletos';
import { useContratos } from '../../hooks/useContratos';
import { usePagination } from '../../hooks/usePagination';
import { FilterBoletoDto, Boleto, Contrato } from '../../types';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { SearchBar } from '../../components/SearchBar/SearchBar';
import { Pagination } from '../../components/Pagination/Pagination';
import { boletosService } from '../../services/boletos.service';
import { Modal } from '../../components/Modal/Modal';
import { useQueryClient } from '@tanstack/react-query';
import { useNotification } from '../../hooks/useNotification';
import { ConfirmModal } from '../../components/ConfirmModal/ConfirmModal';
import './Boletos.css';

export const Boletos = () => {
  const { success, error } = useNotification();
  const [filters, setFilters] = useState<FilterBoletoDto>({});
  const [searchQuery, setSearchQuery] = useState('');
  const [isGerarModalOpen, setIsGerarModalOpen] = useState(false);
  const [modoGeracao, setModoGeracao] = useState<'contrato' | 'mes-ano' | 'data'>('contrato');
  const [modoSelecaoContrato, setModoSelecaoContrato] = useState<'unico' | 'multiplos'>('unico');
  const [contratoSelecionado, setContratoSelecionado] = useState<number | null>(null);
  const [contratosSelecionados, setContratosSelecionados] = useState<number[]>([]);
  const [mes, setMes] = useState<number>(new Date().getMonth() + 1);
  const [ano, setAno] = useState<number>(new Date().getFullYear());
  const [dataInicio, setDataInicio] = useState<string>('');
  const [dataFim, setDataFim] = useState<string>('');
  const [isGerando, setIsGerando] = useState(false);
  const [previewData, setPreviewData] = useState<{
    contratos: Contrato[];

    totalBoletos: number;
    valorTotal: number;
  }>({ contratos: [], totalBoletos: 0, valorTotal: 0 });
  const [isLiquidarModalOpen, setIsLiquidarModalOpen] = useState(false);
  const [boletoParaLiquidar, setBoletoParaLiquidar] = useState<Boleto | null>(null);
  const [dataPagamento, setDataPagamento] = useState<string>('');
  const [observacoes, setObservacoes] = useState<string>('');
  // Estados para filtro de período no contrato específico
  const [periodoInicio, setPeriodoInicio] = useState<string>('');
  const [periodoFim, setPeriodoFim] = useState<string>('');
  const [boletosContrato, setBoletosContrato] = useState<Boleto[]>([]);
  const [isLoadingBoletosContrato, setIsLoadingBoletosContrato] = useState(false);
  // Estados para filtro de período em múltiplos contratos
  const [periodoInicioMultiplos, setPeriodoInicioMultiplos] = useState<string>('');
  const [periodoFimMultiplos, setPeriodoFimMultiplos] = useState<string>('');
  const [boletosMultiplosContratos, setBoletosMultiplosContratos] = useState<Boleto[]>([]);
  const [isLoadingBoletosMultiplos, setIsLoadingBoletosMultiplos] = useState(false);
  const [isLiquidando, setIsLiquidando] = useState(false);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [isCancelarModalOpen, setIsCancelarModalOpen] = useState(false);
  const [filtersCancelar, setFiltersCancelar] = useState<FilterBoletoDto>({});
  const [searchQueryCancelar, setSearchQueryCancelar] = useState('');
  const [boletosSelecionadosCancelar, setBoletosSelecionadosCancelar] = useState<Set<number>>(new Set());
  
  const { listQuery, removeMutation } = useBoletos(filters);
  const { listQuery: contratosQuery } = useContratos();
  const queryClient = useQueryClient();

  const boletos = listQuery.data || [];
  const contratos = contratosQuery.data || [];
  const isLoading = listQuery.isLoading;

  const filteredBoletos = boletos.filter((boleto) => {
    if (!searchQuery.trim()) return true;
    const query = searchQuery.toLowerCase();
    return (
      boleto.numero_boleto.toLowerCase().includes(query) ||
      boleto.nosso_numero?.toLowerCase().includes(query) ||
      String(boleto.parcela).includes(query)
    );
  });

  const { paginatedItems, currentPage, totalPages, goToPage, totalItems, itemsPerPage } =
    usePagination(filteredBoletos, 20);

  const handleFilterChange = (key: keyof FilterBoletoDto, value: string) => {
    setFilters((prev) => {
      const newFilters = { ...prev };
      if (value) {
        if (key === 'contrato_id' || key === 'cliente_id') {
          newFilters[key] = Number(value) as any;
        } else {
          newFilters[key] = value as any;
        }
      } else {
        delete newFilters[key];
      }
      return newFilters;
    });
  };

  const handleDelete = () => {
    if (deleteId) {
      removeMutation.mutate(deleteId, {
        onSuccess: () => {
          setDeleteId(null);
        },
      });
    }
  };

  const handleFilterChangeCancelar = (key: keyof FilterBoletoDto, value: string) => {
    setFiltersCancelar((prev) => {
      const newFilters = { ...prev };
      if (value) {
        if (key === 'contrato_id' || key === 'cliente_id') {
          newFilters[key] = Number(value) as any;
        } else {
          newFilters[key] = value as any;
        }
      } else {
        delete newFilters[key];
      }
      return newFilters;
    });
  };

  const toggleBoletoSelecionado = (boletoId: number) => {
    const novoSet = new Set(boletosSelecionadosCancelar);
    if (novoSet.has(boletoId)) {
      novoSet.delete(boletoId);
    } else {
      novoSet.add(boletoId);
    }
    setBoletosSelecionadosCancelar(novoSet);
  };

  const toggleTodosBoletos = () => {
    if (boletosSelecionadosCancelar.size === filteredBoletosCancelar.length) {
      setBoletosSelecionadosCancelar(new Set());
    } else {
      setBoletosSelecionadosCancelar(new Set(filteredBoletosCancelar.map(b => b.id)));
    }
  };

  const limparSelecaoBoletos = () => {
    setBoletosSelecionadosCancelar(new Set());
  };

  const { listQuery: cancelarListQuery } = useBoletos(filtersCancelar);
  const boletosCancelar = cancelarListQuery.data || [];
  
  const filteredBoletosCancelar = boletosCancelar.filter((boleto) => {
    // Excluir boletos que já estão cancelados
    if (boleto.status === 'cancelado') return false;
    
    if (!searchQueryCancelar.trim()) return true;
    const query = searchQueryCancelar.toLowerCase();
    return (
      boleto.numero_boleto.toLowerCase().includes(query) ||
      boleto.nosso_numero?.toLowerCase().includes(query) ||
      String(boleto.parcela).includes(query)
    );
  });

  const handleCancelarMultiplos = async (boletosParaCancelar: Boleto[]) => {
    if (boletosParaCancelar.length === 0) {
      error('Nenhum boleto selecionado', 'Selecione pelo menos um boleto para cancelar');
      return;
    }

    try {
      setIsGerando(true);
      let cancelados = 0;
      let erros = 0;

      for (const boleto of boletosParaCancelar) {
        try {
          await boletosService.update(boleto.id, {
            status: 'cancelado',
          });
          cancelados++;
        } catch (err) {
          erros++;
        }
      }

      queryClient.invalidateQueries({ queryKey: ['boletos'] });
      setIsCancelarModalOpen(false);
      setFiltersCancelar({});
      setSearchQueryCancelar('');
      limparSelecaoBoletos();

      success(
        `✓ Cancelamento realizado`,
        `${cancelados} boleto(s) cancelado(s)${erros > 0 ? `, ${erros} erro(s)` : ''}`
      );
    } catch (errorObj: any) {
      error('Erro ao cancelar boletos', errorObj?.message || 'Erro desconhecido');
    } finally {
      setIsGerando(false);
    }
  };

  const handleGerarBoletos = async () => {
    try {
      setIsGerando(true);
      let filtros: any = {};

      if (modoGeracao === 'contrato') {
        if (modoSelecaoContrato === 'unico') {
          if (contratoSelecionado) {
            filtros.contrato_id = contratoSelecionado;
            // Adicionar filtros de período se estiverem preenchidos
            if (periodoInicio) filtros.data_vencimento_inicio = periodoInicio;
            if (periodoFim) filtros.data_vencimento_fim = periodoFim;
          } else {
            error('Validação', 'Selecione um contrato');
            setIsGerando(false);
            return;
          }
        } else {
          if (contratosSelecionados.length > 0) {
            filtros.contrato_ids = contratosSelecionados;
            // Adicionar filtros de período se estiverem preenchidos
            if (periodoInicioMultiplos) filtros.data_vencimento_inicio = periodoInicioMultiplos;
            if (periodoFimMultiplos) filtros.data_vencimento_fim = periodoFimMultiplos;
          } else {
            error('Validação', 'Selecione pelo menos um contrato');
            setIsGerando(false);
            return;
          }
        }
      } else if (modoGeracao === 'mes-ano') {
        filtros.mes = mes;
        filtros.ano = ano;
      } else if (modoGeracao === 'data') {
        if (!dataInicio && !dataFim) {
          error('Validação', 'Informe pelo menos uma data');
          setIsGerando(false);
          return;
        }
        if (dataInicio) filtros.data_vencimento_inicio = dataInicio;
        if (dataFim) filtros.data_vencimento_fim = dataFim;
      }

      const resultado = await boletosService.gerarBoletosManualmente(filtros);
      success(`Boletos gerados com sucesso!`, `Total de ${resultado.quantidadeGerados} boleto(s)`);
      
      // Atualizar lista de boletos
      queryClient.invalidateQueries({ queryKey: ['boletos'] });
      
      // Fechar modal e limpar campos
      setIsGerarModalOpen(false);
      setModoSelecaoContrato('unico');
      setContratoSelecionado(null);
      setContratosSelecionados([]);
      
    } catch (errorObj: any) {
      const errorMessage = errorObj?.response?.data?.message || 'Erro ao gerar boletos';
      error('Erro ao gerar boletos', errorMessage);
    } finally {
      setIsGerando(false);
    }
  };

  const handleToggleContrato = (contratoId: number) => {
    setContratosSelecionados((prev) => {
      const newSelection = prev.includes(contratoId)
        ? prev.filter((id) => id !== contratoId)
        : [...prev, contratoId];
      return newSelection;
    });
  };

  // Função auxiliar para calcular o valor total de um contrato
  // Considera primeira_parcela para a primeira parcela e valor_parcela para as demais
  const calcularValorTotalContrato = (contrato: any): number => {
    const quantidadeParcelas = contrato.quantidade_parcelas || 0;
    if (quantidadeParcelas === 0) return 0;
    
    const primeiraParcela = contrato.primeira_parcela ?? contrato.valor_parcela ?? 0;
    const valorParcela = contrato.valor_parcela || 0;
    
    // Primeira parcela + (demais parcelas * valor_parcela)
    return primeiraParcela + (valorParcela * (quantidadeParcelas - 1));
  };

  // Função auxiliar para calcular a data de vencimento de uma parcela
  // Replica a lógica do backend
  // Usa timezone local consistentemente para evitar problemas de timezone
  const calcularDataVencimento = (dataAssinatura: string, parcela: number): Date => {
    // Parsear data como local (não UTC) para evitar problemas de timezone
    // dataAssinatura vem no formato "YYYY-MM-DD" que representa uma data local
    const [anoStr, mesStr, diaStr] = dataAssinatura.split('-');
    const anoBase = parseInt(anoStr, 10);
    const mesBase = parseInt(mesStr, 10) - 1; // getMonth() retorna 0-11
    const diaBase = parseInt(diaStr, 10);
    
    // Calcular mês e ano alvo
    const mesAlvo = mesBase + parcela;
    const mesFinal = (mesAlvo - 1) % 12; // 0-11
    const anoFinal = anoBase + Math.floor((mesAlvo - 1) / 12);
    
    // Criar data de vencimento no primeiro dia do mês alvo (timezone local)
    const dataVencimento = new Date(anoFinal, mesFinal, 1);
    
    // Obter último dia do mês alvo
    const ultimoDiaDoMes = new Date(anoFinal, mesFinal + 1, 0).getDate();
    const diaFinal = Math.min(diaBase, ultimoDiaDoMes);
    
    // Definir dia final (timezone local)
    dataVencimento.setDate(diaFinal);
    
    return dataVencimento;
  };

  // Função auxiliar para calcular quantos boletos serão gerados para um contrato
  // baseado nos filtros (mes/ano ou intervalo de datas)
  const calcularBoletosParaContrato = (contrato: any, filtros: {
    mes?: number;
    ano?: number;
    data_vencimento_inicio?: string;
    data_vencimento_fim?: string;
  }): { quantidade: number; valorTotal: number } => {
    const quantidadeParcelas = contrato.quantidade_parcelas || 0;
    if (quantidadeParcelas === 0) return { quantidade: 0, valorTotal: 0 };
    
    let quantidade = 0;
    let valorTotal = 0;
    
    for (let parcela = 1; parcela <= quantidadeParcelas; parcela++) {
      const dataVencimento = calcularDataVencimento(contrato.data_assinatura, parcela);
      
      // Converter para string no formato YYYY-MM-DD usando timezone local
      // Evita problemas de timezone ao usar toISOString() que converte para UTC
      const ano = dataVencimento.getFullYear();
      const mes = String(dataVencimento.getMonth() + 1).padStart(2, '0');
      const dia = String(dataVencimento.getDate()).padStart(2, '0');
      const dataVencimentoStr = `${ano}-${mes}-${dia}`;
      
      let deveIncluir = false;
      
      if (filtros.mes && filtros.ano) {
        // Modo mes-ano: verifica se a data de vencimento corresponde ao mês/ano
        // Usa getMonth() e getFullYear() que já estão no timezone local
        deveIncluir = (dataVencimento.getMonth() + 1 === filtros.mes) && 
                      (dataVencimento.getFullYear() === filtros.ano);
      } else if (filtros.data_vencimento_inicio || filtros.data_vencimento_fim) {
        // Modo intervalo de datas: verifica se está dentro do intervalo
        // Compara strings YYYY-MM-DD diretamente (ambas em timezone local)
        deveIncluir = 
          (!filtros.data_vencimento_inicio || dataVencimentoStr >= filtros.data_vencimento_inicio) &&
          (!filtros.data_vencimento_fim || dataVencimentoStr <= filtros.data_vencimento_fim);
      }
      
      if (deveIncluir) {
        quantidade++;
        const valorParcelaAtual = parcela === 1 
          ? (contrato.primeira_parcela ?? contrato.valor_parcela ?? 0)
          : (contrato.valor_parcela || 0);
        valorTotal += valorParcelaAtual;
      }
    }
    
    return { quantidade, valorTotal };
  };

  // Calcular preview dos dados que serão gerados
  useEffect(() => {
    const calcularPreview = () => {
      if (modoGeracao === 'contrato') {
        let contratosPreview: any[] = [];
        
        if (modoSelecaoContrato === 'unico' && contratoSelecionado) {
          const contrato = contratos.find(c => c.id === contratoSelecionado);
          if (contrato) {
            contratosPreview = [contrato];
          }
        } else if (modoSelecaoContrato === 'multiplos' && contratosSelecionados.length > 0) {
          contratosPreview = contratos.filter(c => contratosSelecionados.includes(c.id));
        }
        
        // Se há período selecionado, calcular apenas os boletos dentro do período
        // Usar o período correto dependendo do modo de seleção
        const periodoInicioAtual = modoSelecaoContrato === 'unico' ? periodoInicio : periodoInicioMultiplos;
        const periodoFimAtual = modoSelecaoContrato === 'unico' ? periodoFim : periodoFimMultiplos;
        
        if (periodoInicioAtual || periodoFimAtual) {
          const contratosComBoletos = contratosPreview
            .map(contrato => {
              const { quantidade, valorTotal: valor } = calcularBoletosParaContrato(contrato, {
                data_vencimento_inicio: periodoInicioAtual || undefined,
                data_vencimento_fim: periodoFimAtual || undefined,
              });
              return {
                ...contrato,
                quantidade_boletos_preview: quantidade,
                valor_total_preview: valor,
              };
            })
            .filter(c => c.quantidade_boletos_preview > 0); // Apenas contratos que terão boletos gerados no período
          
          const totalBoletos = contratosComBoletos.reduce((acc, c) => acc + (c.quantidade_boletos_preview || 0), 0);
          const valorTotal = contratosComBoletos.reduce((acc, c) => acc + (c.valor_total_preview || 0), 0);
          
          setPreviewData({
            contratos: contratosComBoletos,
            totalBoletos,
            valorTotal,
          });
        } else {
          // Sem período, mostrar todas as parcelas
          const totalBoletos = contratosPreview.reduce((acc, c) => acc + (c.quantidade_parcelas || 0), 0);
          const valorTotal = contratosPreview.reduce((acc, c) => acc + calcularValorTotalContrato(c), 0);
          
          setPreviewData({
            contratos: contratosPreview,
            totalBoletos,
            valorTotal,
          });
        }
      } else if (modoGeracao === 'mes-ano' && mes && ano) {
        // Filtrar contratos ativos
        const contratosAtivos = contratos.filter(c => c.status === 'ativo');
        
        // Calcular boletos que serão gerados para cada contrato
        const contratosComBoletos = contratosAtivos
          .map(contrato => {
            const { quantidade, valorTotal: valor } = calcularBoletosParaContrato(contrato, { mes, ano });
            return {
              ...contrato,
              quantidade_boletos_preview: quantidade,
              valor_total_preview: valor,
            };
          })
          .filter(c => c.quantidade_boletos_preview > 0); // Apenas contratos que terão boletos gerados
        
        const totalBoletos = contratosComBoletos.reduce((acc, c) => acc + (c.quantidade_boletos_preview || 0), 0);
        const valorTotal = contratosComBoletos.reduce((acc, c) => acc + (c.valor_total_preview || 0), 0);
        
        setPreviewData({
          contratos: contratosComBoletos,
          totalBoletos,
          valorTotal,
        });
      } else if (modoGeracao === 'data' && (dataInicio || dataFim)) {
        // Filtrar contratos ativos
        const contratosAtivos = contratos.filter(c => c.status === 'ativo');
        
        // Calcular boletos que serão gerados para cada contrato
        const contratosComBoletos = contratosAtivos
          .map(contrato => {
            const { quantidade, valorTotal: valor } = calcularBoletosParaContrato(contrato, {
              data_vencimento_inicio: dataInicio || undefined,
              data_vencimento_fim: dataFim || undefined,
            });
            return {
              ...contrato,
              quantidade_boletos_preview: quantidade,
              valor_total_preview: valor,
            };
          })
          .filter(c => c.quantidade_boletos_preview > 0); // Apenas contratos que terão boletos gerados
        
        const totalBoletos = contratosComBoletos.reduce((acc, c) => acc + (c.quantidade_boletos_preview || 0), 0);
        const valorTotal = contratosComBoletos.reduce((acc, c) => acc + (c.valor_total_preview || 0), 0);
        
        setPreviewData({
          contratos: contratosComBoletos,
          totalBoletos,
          valorTotal,
        });
      } else {
        setPreviewData({ contratos: [], totalBoletos: 0, valorTotal: 0 });
      }
    };
    
    calcularPreview();
  }, [modoGeracao, modoSelecaoContrato, contratoSelecionado, contratosSelecionados, contratos, mes, ano, dataInicio, dataFim, periodoInicio, periodoFim, periodoInicioMultiplos, periodoFimMultiplos]);

  // Função para fechar o modal de gerar boletos (chama handleClose do Modal)
  const handleCloseGerarModal = () => {
    setIsGerarModalOpen(false);
    setModoSelecaoContrato('unico');
    setContratoSelecionado(null);
    setContratosSelecionados([]);
    
    setPeriodoInicio('');
    setPeriodoFim('');
    setBoletosContrato([]);
    setPeriodoInicioMultiplos('');
    setPeriodoFimMultiplos('');
    setBoletosMultiplosContratos([]);
  };

  const carregarBoletosContrato = useCallback(async (contratoId: number, dataInicio?: string, dataFim?: string) => {
    try {
      setIsLoadingBoletosContrato(true);
      
      // Buscar o contrato
      const contrato = contratos.find(c => c.id === contratoId);
      if (!contrato) {
        setBoletosContrato([]);
        return;
      }
      
      // Buscar boletos já existentes
      const boletosExistentes = await boletosService.findByContrato(contratoId);
      
      // Calcular quais boletos serão gerados dentro do período
      const boletosParaGerar: Boleto[] = [];
      const quantidadeParcelas = contrato.quantidade_parcelas || 0;
      
      for (let parcela = 1; parcela <= quantidadeParcelas; parcela++) {
        const dataVencimento = calcularDataVencimento(contrato.data_assinatura, parcela);
        const ano = dataVencimento.getFullYear();
        const mes = String(dataVencimento.getMonth() + 1).padStart(2, '0');
        const dia = String(dataVencimento.getDate()).padStart(2, '0');
        const dataVencimentoStr = `${ano}-${mes}-${dia}`;
        
        // Verificar se está dentro do período
        const dentroPeriodo = 
          (!dataInicio || dataVencimentoStr >= dataInicio) &&
          (!dataFim || dataVencimentoStr <= dataFim);
        
        if (dentroPeriodo) {
          // Verificar se o boleto já existe
          const boletoExistente = boletosExistentes.find(b => b.parcela === parcela);
          
          if (boletoExistente) {
            // Se existe e está pendente, incluir
            if (boletoExistente.status === 'aberto' || boletoExistente.status === 'vencido') {
              boletosParaGerar.push(boletoExistente);
            }
          } else {
            // Se não existe, criar um boleto virtual para exibição
            const valorParcelaAtual = parcela === 1 
              ? (contrato.primeira_parcela ?? contrato.valor_parcela ?? 0)
              : (contrato.valor_parcela || 0);
            
            boletosParaGerar.push({
              id: 0, // ID temporário (boleto ainda não foi gerado)
              contrato_id: contratoId,
              cliente_id: contrato.cliente_id,
              numero_boleto: `PENDENTE-${contrato.numero_contrato}-${parcela}`,
              parcela,
              valor_parcela: valorParcelaAtual,
              data_vencimento: dataVencimentoStr,
              status: 'aberto' as const,
              created_at: '',
              updated_at: '',
            } as Boleto);
          }
        }
      }
      
      // Ordenar por parcela
      boletosParaGerar.sort((a, b) => a.parcela - b.parcela);
      
      setBoletosContrato(boletosParaGerar);
    } catch (errorObj) {
      console.error('Erro ao carregar boletos do contrato:', errorObj);
      setBoletosContrato([]);
    } finally {
      setIsLoadingBoletosContrato(false);
    }
  }, [contratos]);

  // Função para carregar boletos de múltiplos contratos dentro de um período
  const carregarBoletosMultiplosContratos = useCallback(async (contratoIds: number[], dataInicio?: string, dataFim?: string) => {
    try {
      setIsLoadingBoletosMultiplos(true);
      
      const boletosParaGerar: Boleto[] = [];
      
      // Processar cada contrato selecionado
      for (const contratoId of contratoIds) {
        const contrato = contratos.find(c => c.id === contratoId);
        if (!contrato) continue;
        
        // Buscar boletos já existentes para este contrato
        const boletosExistentes = await boletosService.findByContrato(contratoId);
        const quantidadeParcelas = contrato.quantidade_parcelas || 0;
        
        for (let parcela = 1; parcela <= quantidadeParcelas; parcela++) {
          const dataVencimento = calcularDataVencimento(contrato.data_assinatura, parcela);
          const ano = dataVencimento.getFullYear();
          const mes = String(dataVencimento.getMonth() + 1).padStart(2, '0');
          const dia = String(dataVencimento.getDate()).padStart(2, '0');
          const dataVencimentoStr = `${ano}-${mes}-${dia}`;
          
          // Verificar se está dentro do período
          const dentroPeriodo = 
            (!dataInicio || dataVencimentoStr >= dataInicio) &&
            (!dataFim || dataVencimentoStr <= dataFim);
          
          if (dentroPeriodo) {
            // Verificar se o boleto já existe
            const boletoExistente = boletosExistentes.find(b => b.parcela === parcela);
            
            if (boletoExistente) {
              // Se existe e está pendente, incluir
              if (boletoExistente.status === 'aberto' || boletoExistente.status === 'vencido') {
                boletosParaGerar.push(boletoExistente);
              }
            } else {
              // Se não existe, criar um boleto virtual para exibição
              const valorParcelaAtual = parcela === 1 
                ? (contrato.primeira_parcela ?? contrato.valor_parcela ?? 0)
                : (contrato.valor_parcela || 0);
              
              boletosParaGerar.push({
                id: 0, // ID temporário (boleto ainda não foi gerado)
                contrato_id: contratoId,
                cliente_id: contrato.cliente_id,
                numero_boleto: `PENDENTE-${contrato.numero_contrato}-${parcela}`,
                parcela,
                valor_parcela: valorParcelaAtual,
                data_vencimento: dataVencimentoStr,
                status: 'aberto' as const,
                created_at: '',
                updated_at: '',
              } as Boleto);
            }
          }
        }
      }
      
      // Ordenar por contrato e depois por parcela
      boletosParaGerar.sort((a, b) => {
        if (a.contrato_id !== b.contrato_id) {
          return a.contrato_id - b.contrato_id;
        }
        return a.parcela - b.parcela;
      });
      
      setBoletosMultiplosContratos(boletosParaGerar);
    } catch (errorObj) {
      console.error('Erro ao carregar boletos dos contratos:', errorObj);
      setBoletosMultiplosContratos([]);
    } finally {
      setIsLoadingBoletosMultiplos(false);
    }
  }, [contratos]);

  // useEffect para recarregar boletos quando período ou contrato mudar (contrato único)
  useEffect(() => {
    if (contratoSelecionado) {
      carregarBoletosContrato(contratoSelecionado, periodoInicio || undefined, periodoFim || undefined);
    }
  }, [contratoSelecionado, periodoInicio, periodoFim, carregarBoletosContrato]);

  // useEffect para recarregar boletos quando período ou contratos múltiplos mudarem
  useEffect(() => {
    if (contratosSelecionados.length > 0) {
      carregarBoletosMultiplosContratos(
        contratosSelecionados,
        periodoInicioMultiplos || undefined,
        periodoFimMultiplos || undefined
      );
    } else {
      setBoletosMultiplosContratos([]);
    }
  }, [contratosSelecionados, periodoInicioMultiplos, periodoFimMultiplos, carregarBoletosMultiplosContratos]);

  const handleOpenLiquidarModal = (boleto: Boleto) => {
    if (boleto.status === 'liquidado' || boleto.status === 'baixado') {
      error('Boleto já pago', 'Este boleto já foi liquidado ou baixado.');
      return;
    }
    if (boleto.status === 'cancelado') {
      error('Boleto cancelado', 'Não é possível liquidar um boleto cancelado.');
      return;
    }
    const dataInicial = new Date().toISOString().split('T')[0];
    setBoletoParaLiquidar(boleto);
    setDataPagamento(dataInicial);
    setObservacoes('');
    setIsLiquidarModalOpen(true);
  };

  const handleCloseLiquidarModal = () => {
    setIsLiquidarModalOpen(false);
    setBoletoParaLiquidar(null);
    setDataPagamento('');
    setObservacoes('');
  };

  const handleLiquidarBoleto = async () => {
    if (!boletoParaLiquidar) return;

    try {
      setIsLiquidando(true);
      await boletosService.update(boletoParaLiquidar.id, {
        status: 'baixado',
        data_pagamento: dataPagamento || undefined,
        observacoes: observacoes || undefined,
      });

      success('✓ Boleto baixado', 'Boleto baixado com sucesso!');
      queryClient.invalidateQueries({ queryKey: ['boletos'] });
      handleCloseLiquidarModal();
    } catch (errorObj: any) {
      const errorMessage = errorObj?.response?.data?.message || 'Erro ao liquidar boleto';
      error('Erro ao liquidar boleto', errorMessage);
    } finally {
      setIsLiquidando(false);
    }
  };

  if (isLoading) {
    return <div className="boletos-page">Carregando...</div>;
  }

  return (
    <div className="boletos-page">
      <div className="page-header">
        <h1>Boletos</h1>
        <div className="page-header-actions">
          <button className="btn-primary" onClick={() => setIsGerarModalOpen(true)}>
            Gerar Boletos
          </button>
          <button className="btn-danger" onClick={() => setIsCancelarModalOpen(true)}>
            Cancelar Boletos
          </button>
        </div>
      </div>

      <div className="filters-section">
        <div className="filter-group">
          <label>Status:</label>
          <select
            value={filters.status || ''}
            onChange={(e) => handleFilterChange('status', e.target.value)}
          >
            <option value="">Todos</option>
            <option value="aberto">Aberto</option>
            <option value="liquidado">Liquidado (CNAB)</option>
            <option value="baixado">Baixado (Manual)</option>
            <option value="cancelado">Cancelado</option>
            <option value="vencido">Vencido</option>
          </select>
        </div>
        <div className="filter-group">
          <label>Contrato:</label>
          <select
            value={filters.contrato_id || ''}
            onChange={(e) => handleFilterChange('contrato_id', e.target.value)}
          >
            <option value="">Todos</option>
            {contratos.map((contrato) => (
              <option key={contrato.id} value={contrato.id}>
                {contrato.numero_contrato} - {contrato.cliente_nome || 'Sem nome'}
              </option>
            ))}
          </select>
        </div>
        <div className="filter-group">
          <label>Cliente:</label>
          <select
            value={filters.cliente_id || ''}
            onChange={(e) => handleFilterChange('cliente_id', e.target.value)}
          >
            <option value="">Todos</option>
            {contratos
              .filter((c, index, self) => self.findIndex((t) => t.cliente_id === c.cliente_id) === index)
              .map((contrato) => (
                <option key={contrato.cliente_id} value={contrato.cliente_id}>
                  {contrato.cliente_nome || `Cliente ${contrato.cliente_id}`}
                </option>
              ))}
          </select>
        </div>
        <div className="filter-group">
          <label>Vencimento Início:</label>
          <input
            type="date"
            value={filters.data_vencimento_inicio || ''}
            onChange={(e) => handleFilterChange('data_vencimento_inicio', e.target.value)}
          />
        </div>
        <div className="filter-group">
          <label>Vencimento Fim:</label>
          <input
            type="date"
            value={filters.data_vencimento_fim || ''}
            onChange={(e) => handleFilterChange('data_vencimento_fim', e.target.value)}
          />
        </div>
        <div className="filter-group">
          <label>Pagamento Início:</label>
          <input
            type="date"
            value={filters.data_pagamento_inicio || ''}
            onChange={(e) => handleFilterChange('data_pagamento_inicio', e.target.value)}
          />
        </div>
        <div className="filter-group">
          <label>Pagamento Fim:</label>
          <input
            type="date"
            value={filters.data_pagamento_fim || ''}
            onChange={(e) => handleFilterChange('data_pagamento_fim', e.target.value)}
          />
        </div>
        <button
          className="btn-secondary"
          onClick={() => setFilters({})}
        >
          Limpar Filtros
        </button>
      </div>

      <SearchBar
        placeholder="Buscar por número do boleto, nosso número ou parcela..."
        onSearch={setSearchQuery}
      />

      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Número do Boleto</th>
              <th>Cliente</th>
              <th>Nosso Número</th>
              <th>Parcela</th>
              <th>Valor</th>
              <th>Vencimento</th>
              <th>Pagamento</th>
              <th>Status</th>
              <th>Ações</th>
            </tr>
          </thead>
          <tbody>
            {paginatedItems.length === 0 ? (
              <tr>
                <td colSpan={10} className="empty-state">
                  Nenhum boleto encontrado
                </td>
              </tr>
            ) : (
              paginatedItems.map((boleto) => (
                <tr key={boleto.id}>
                  <td>{boleto.id}</td>
                  <td>{boleto.numero_boleto}</td>
                  <td>{boleto.cliente_nome || '-'}</td>
                  <td>{boleto.nosso_numero || '-'}</td>
                  <td>{boleto.parcela}</td>
                  <td>{formatCurrency(boleto.valor_parcela)}</td>
                  <td>{formatDate(boleto.data_vencimento)}</td>
                  <td>{formatDate(boleto.data_pagamento)}</td>
                  <td>
                    <span className={`status-badge status-${boleto.status}`}>
                      {boleto.status}
                    </span>
                  </td>
                  <td>
                    <div className="table-actions">
                      {boleto.status !== 'liquidado' && boleto.status !== 'baixado' && boleto.status !== 'cancelado' && (
                        <button
                          className="btn-action btn-liquidar"
                          onClick={() => handleOpenLiquidarModal(boleto)}
                          title="Liquidar boleto"
                        >
                          Liquidar
                        </button>
                      )}
                      {!boleto.nosso_numero && (
                        <button
                          className="btn-action btn-delete"
                          onClick={() => setDeleteId(boleto.id)}
                          title="Excluir boleto"
                          disabled={removeMutation.isPending}
                        >
                          Excluir
                        </button>
                      )}
                      {boleto.nosso_numero && (
                        <span className="text-muted" title="Boleto não pode ser excluído pois já foi incluído em uma remessa CNAB">
                          CNAB
                        </span>
                      )}
                      {(boleto.status === 'liquidado' || boleto.status === 'baixado') && (
                        <span className="text-muted">
                          {boleto.status === 'liquidado' ? 'Liquidado (CNAB)' : 'Baixado (Manual)'}
                        </span>
                      )}
                      {boleto.status === 'cancelado' && (
                        <span className="text-muted">Cancelado</span>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          onPageChange={goToPage}
          itemsPerPage={itemsPerPage}
          totalItems={totalItems}
        />
      )}

      {/* Modal Gerar Boletos */}
      <Modal
        isOpen={isGerarModalOpen}
        onClose={handleCloseGerarModal}
        title="Gerar Boletos Manualmente"
        size="large"
        onRequestClose={handleCloseGerarModal}
      >
        <div className="gerar-boletos-form">
          <div className="form-layout">
            <div className="form-left">
              <div className="form-section">
                <h3>📋 Modo de Geração</h3>
                <div className="radio-group">
                  <label>
                    <input
                      type="radio"
                      value="contrato"
                      checked={modoGeracao === 'contrato'}
                      onChange={(e) => {
                        setModoGeracao(e.target.value as 'contrato');
                      }}
                    />
                    <span>Por Contrato(s)</span>
                  </label>
                  <label>
                    <input
                      type="radio"
                      value="mes-ano"
                      checked={modoGeracao === 'mes-ano'}
                      onChange={(e) => {
                        setModoGeracao(e.target.value as 'mes-ano');
                      }}
                    />
                    <span>Por Mês/Ano</span>
                  </label>
                  <label>
                    <input
                      type="radio"
                      value="data"
                      checked={modoGeracao === 'data'}
                      onChange={(e) => {
                        setModoGeracao(e.target.value as 'data');
                      }}
                    />
                    <span>Por Intervalo de Datas</span>
                  </label>
                </div>
              </div>

              {modoGeracao === 'contrato' && (
                <div className="form-section">
                  <h3>📝 Seleção de Contrato(s)</h3>
                  <div className="contratos-selection-container">
                    <div className="selection-option">
                      <label>
                        <input
                          type="radio"
                          name="tipoSelecao"
                          checked={modoSelecaoContrato === 'unico'}
                          onChange={() => {
                            setModoSelecaoContrato('unico');
                            setContratoSelecionado(null);
                            setContratosSelecionados([]);
                          }}
                        />
                        <span>Selecionar um contrato específico</span>
                      </label>
                    </div>
                    {modoSelecaoContrato === 'unico' && (
                      <div className="contrato-unico-container">
                        <select
                          value={contratoSelecionado || ''}
                          onChange={(e) => {
                            const contratoId = e.target.value ? parseInt(e.target.value) : null;
                            setContratoSelecionado(contratoId);
                            if (contratoId) {
                              // Passar os parâmetros de período se existirem
                              carregarBoletosContrato(
                                contratoId, 
                                periodoInicio || undefined, 
                                periodoFim || undefined
                              );
                            } else {
                              setBoletosContrato([]);
                            }
                          }}
                          className="contrato-select"
                        >
                          <option value="">Selecione um contrato</option>
                          {contratos
                            .filter((c) => c.status === 'ativo')
                            .map((contrato) => (
                              <option key={contrato.id} value={contrato.id}>
                                {contrato.numero_contrato} - {contrato.cliente_nome}
                              </option>
                            ))}
                        </select>
                        
                        {contratoSelecionado && (
                          <div className="periodo-filtro-container">
                            <h4>📅 Filtrar por Período</h4>
                            <div className="periodo-filtro-fields">
                              <div className="form-field">
                                <label>Data Inicial:</label>
                                <input
                                  type="date"
                                  value={periodoInicio}
                                  onChange={(e) => {
                                    setPeriodoInicio(e.target.value);
                                  }}
                                />
                              </div>
                              <div className="form-field">
                                <label>Data Final:</label>
                                <input
                                  type="date"
                                  value={periodoFim}
                                  onChange={(e) => {
                                    setPeriodoFim(e.target.value);
                                  }}
                                />
                              </div>
                              <button
                                type="button"
                                className="btn-secondary btn-sm"
                                onClick={() => {
                                  setPeriodoInicio('');
                                  setPeriodoFim('');
                                  if (contratoSelecionado) {
                                    carregarBoletosContrato(contratoSelecionado);
                                  }
                                }}
                              >
                                Limpar Período
                              </button>
                            </div>
                            
                            {isLoadingBoletosContrato ? (
                              <div className="loading-state">Carregando boletos...</div>
                            ) : boletosContrato.length > 0 ? (
                              <div className="boletos-pendentes-container">
                                <h4>📋 Boletos Pendentes ({boletosContrato.length})</h4>
                                <div className="boletos-pendentes-list">
                                  <table className="boletos-pendentes-table">
                                    <thead>
                                      <tr>
                                        <th>Parcela</th>
                                        <th>Valor</th>
                                        <th>Vencimento</th>
                                        <th>Status</th>
                                      </tr>
                                    </thead>
                                    <tbody>
                                      {boletosContrato.map((boleto) => (
                                        <tr key={boleto.id}>
                                          <td>{boleto.parcela}</td>
                                          <td>{formatCurrency(boleto.valor_parcela)}</td>
                                          <td>{formatDate(boleto.data_vencimento)}</td>
                                          <td>
                                            <span className={`status-badge status-${boleto.status}`}>
                                              {boleto.status}
                                            </span>
                                          </td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              </div>
                            ) : (
                              <div className="empty-state">
                                Nenhum boleto pendente encontrado para este contrato no período selecionado.
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    <div className="selection-option">
                      <label>
                        <input
                          type="radio"
                          name="tipoSelecao"
                          checked={modoSelecaoContrato === 'multiplos'}
                          onChange={() => {
                            setModoSelecaoContrato('multiplos');
                            setContratoSelecionado(null);
                            setContratosSelecionados([]);
                          }}
                        />
                        <span>Selecionar múltiplos contratos</span>
                      </label>
                    </div>
                    {modoSelecaoContrato === 'multiplos' && (
                      <div className="contratos-multiplos-container">
                        <div className="contratos-checklist">
                          {contratos
                            .filter((c) => c.status === 'ativo')
                            .map((contrato) => (
                              <label key={contrato.id} className="checkbox-label">
                                <input
                                  type="checkbox"
                                  checked={contratosSelecionados.includes(contrato.id)}
                                  onChange={() => handleToggleContrato(contrato.id)}
                                />
                                <span>{contrato.numero_contrato} - {contrato.cliente_nome}</span>
                              </label>
                            ))}
                        </div>
                        
                        {contratosSelecionados.length > 0 && (
                          <div className="periodo-filtro-container">
                            <h4>📅 Filtrar por Período</h4>
                            <div className="periodo-filtro-fields">
                              <div className="form-field">
                                <label>Data Inicial:</label>
                                <input
                                  type="date"
                                  value={periodoInicioMultiplos}
                                  onChange={(e) => {
                                    setPeriodoInicioMultiplos(e.target.value);
                                  }}
                                />
                              </div>
                              <div className="form-field">
                                <label>Data Final:</label>
                                <input
                                  type="date"
                                  value={periodoFimMultiplos}
                                  onChange={(e) => {
                                    setPeriodoFimMultiplos(e.target.value);
                                  }}
                                />
                              </div>
                              <button
                                type="button"
                                className="btn-secondary btn-sm"
                                onClick={() => {
                                  setPeriodoInicioMultiplos('');
                                  setPeriodoFimMultiplos('');
                                  if (contratosSelecionados.length > 0) {
                                    carregarBoletosMultiplosContratos(contratosSelecionados);
                                  }
                                }}
                              >
                                Limpar Período
                              </button>
                            </div>
                            
                            {isLoadingBoletosMultiplos ? (
                              <div className="loading-state">Carregando boletos...</div>
                            ) : boletosMultiplosContratos.length > 0 ? (
                              <div className="boletos-pendentes-container">
                                <h4>📋 Boletos a Gerar ({boletosMultiplosContratos.length})</h4>
                                <div className="boletos-pendentes-list">
                                  <table className="boletos-pendentes-table">
                                    <thead>
                                      <tr>
                                        <th>Contrato</th>
                                        <th>Cliente</th>
                                        <th>Parcela</th>
                                        <th>Vencimento</th>
                                        <th>Valor</th>
                                        <th>Status</th>
                                      </tr>
                                    </thead>
                                    <tbody>
                                      {boletosMultiplosContratos.map((boleto) => {
                                        const contrato = contratos.find(c => c.id === boleto.contrato_id);
                                        return (
                                          <tr key={`${boleto.contrato_id}-${boleto.parcela}`}>
                                            <td>{contrato?.numero_contrato || boleto.contrato_id}</td>
                                            <td>{contrato?.cliente_nome || 'N/A'}</td>
                                            <td>{boleto.parcela}</td>
                                            <td>{formatDate(boleto.data_vencimento)}</td>
                                            <td>{formatCurrency(boleto.valor_parcela)}</td>
                                            <td>
                                              <span className={`status-badge status-${boleto.status}`}>
                                                {boleto.status}
                                              </span>
                                            </td>
                                          </tr>
                                        );
                                      })}
                                    </tbody>
                                  </table>
                                </div>
                              </div>
                            ) : (
                              <div className="empty-state">
                                {periodoInicioMultiplos || periodoFimMultiplos
                                  ? 'Nenhum boleto encontrado para os contratos selecionados no período.'
                                  : 'Selecione um período para visualizar os boletos que serão gerados.'}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {modoGeracao === 'mes-ano' && (
                <div className="form-section">
                  <h3>📅 Período (Mês/Ano)</h3>
                  <div className="form-row">
                    <div className="form-field">
                      <label>Mês:</label>
                      <select
                        value={mes}
                        onChange={(e) => {
                          setMes(parseInt(e.target.value));
                        }}
                      >
                        {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                          <option key={m} value={m}>
                            {m.toString().padStart(2, '0')}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="form-field">
                      <label>Ano:</label>
                      <input
                        type="number"
                        value={ano}
                        onChange={(e) => {
                          setAno(parseInt(e.target.value));
                        }}
                        min="2000"
                        max="2100"
                      />
                    </div>
                  </div>
                </div>
              )}

              {modoGeracao === 'data' && (
                <div className="form-section">
                  <h3>📅 Intervalo de Datas</h3>
                  <div className="form-row">
                    <div className="form-field">
                      <label>Data Início:</label>
                      <input
                        type="date"
                        value={dataInicio}
                        onChange={(e) => {
                          setDataInicio(e.target.value);
                        }}
                      />
                    </div>
                    <div className="form-field">
                      <label>Data Fim:</label>
                      <input
                        type="date"
                        value={dataFim}
                        onChange={(e) => {
                          setDataFim(e.target.value);
                        }}
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Preview/Resumo */}
            <div className="form-right">
              <div className="preview-section">
                <h3>📊 Resumo da Geração</h3>
                
                {previewData.contratos.length > 0 && (
                  <>
                    <div className="preview-cards">
                      <div className="preview-card">
                        <div className="preview-card-icon">📄</div>
                        <div className="preview-card-content">
                          <div className="preview-card-label">
                            {modoGeracao === 'contrato' ? 'Contratos Selecionados' : 'Contratos Afetados'}
                          </div>
                          <div className="preview-card-value">{previewData.contratos.length}</div>
                        </div>
                      </div>
                      <div className="preview-card">
                        <div className="preview-card-icon">🧾</div>
                        <div className="preview-card-content">
                          <div className="preview-card-label">Boletos a Gerar</div>
                          <div className="preview-card-value">{previewData.totalBoletos}</div>
                        </div>
                      </div>
                      <div className="preview-card">
                        <div className="preview-card-icon">💰</div>
                        <div className="preview-card-content">
                          <div className="preview-card-label">Valor Total</div>
                          <div className="preview-card-value">{formatCurrency(previewData.valorTotal)}</div>
                        </div>
                      </div>
                    </div>

                    <div className="preview-details">
                      <h4>Detalhes dos Contratos</h4>
                      <div className="preview-table-container">
                        <table className="preview-table">
                          <thead>
                            <tr>
                              <th>Contrato</th>
                              <th>Cliente</th>
                              {modoGeracao === 'contrato' ? (
                                <>
                                  <th>Parcelas</th>
                                  <th>Valor/Parcela</th>
                                  <th>Próximo Vencimento</th>
                                  <th>Total</th>
                                </>
                              ) : (
                                <>
                                  <th>Boletos</th>
                                  <th>Valor Total</th>
                                </>
                              )}
                            </tr>
                          </thead>
                          <tbody>
                            {previewData.contratos.map((contrato) => {
                              if (modoGeracao === 'contrato') {
                                const primeiraParcela = contrato.primeira_parcela ?? contrato.valor_parcela ?? 0;
                                const valorParcela = contrato.valor_parcela || 0;
                                // Verifica se primeira_parcela está definida (não é null/undefined) e é diferente de valor_parcela
                                // Usa != null para permitir 0 como valor válido
                                const temPrimeiraParcelaDiferente = contrato.primeira_parcela != null && contrato.primeira_parcela !== valorParcela;
                                const valorPorParcelaTexto = temPrimeiraParcelaDiferente 
                                  ? `${formatCurrency(primeiraParcela)} / ${formatCurrency(valorParcela)}`
                                  : formatCurrency(valorParcela);
                                
                                // Usar o período correto dependendo do modo de seleção
                                const periodoInicioAtual = modoSelecaoContrato === 'unico' ? periodoInicio : periodoInicioMultiplos;
                                const periodoFimAtual = modoSelecaoContrato === 'unico' ? periodoFim : periodoFimMultiplos;
                                
                                // Se há período selecionado, usar os valores calculados do preview
                                const quantidadeParcelas = (periodoInicioAtual || periodoFimAtual) && contrato.quantidade_boletos_preview !== undefined
                                  ? contrato.quantidade_boletos_preview
                                  : (contrato.quantidade_parcelas || 0);
                                const valorTotal = (periodoInicioAtual || periodoFimAtual) && contrato.valor_total_preview !== undefined
                                  ? contrato.valor_total_preview
                                  : calcularValorTotalContrato(contrato);
                                
                                // Calcular próximo vencimento (primeira parcela dentro do período, se houver)
                                let proximoVencimentoFormatado = '-';
                                if (contrato.data_assinatura) {
                                  if (periodoInicioAtual || periodoFimAtual) {
                                    // Encontrar a primeira parcela dentro do período
                                    for (let parcela = 1; parcela <= (contrato.quantidade_parcelas || 0); parcela++) {
                                      const dataVenc = calcularDataVencimento(contrato.data_assinatura, parcela);
                                      const ano = dataVenc.getFullYear();
                                      const mes = String(dataVenc.getMonth() + 1).padStart(2, '0');
                                      const dia = String(dataVenc.getDate()).padStart(2, '0');
                                      const dataVencStr = `${ano}-${mes}-${dia}`;
                                      
                                      const dentroPeriodo = 
                                        (!periodoInicioAtual || dataVencStr >= periodoInicioAtual) &&
                                        (!periodoFimAtual || dataVencStr <= periodoFimAtual);
                                      
                                      if (dentroPeriodo) {
                                        proximoVencimentoFormatado = formatDate(dataVencStr);
                                        break;
                                      }
                                    }
                                  } else {
                                    // Sem período, mostrar primeira parcela
                                    const proximoVencimento = calcularDataVencimento(contrato.data_assinatura, 1);
                                    const ano = proximoVencimento.getFullYear();
                                    const mes = String(proximoVencimento.getMonth() + 1).padStart(2, '0');
                                    const dia = String(proximoVencimento.getDate()).padStart(2, '0');
                                    proximoVencimentoFormatado = formatDate(`${ano}-${mes}-${dia}`);
                                  }
                                }
                                
                                return (
                                  <tr key={contrato.id}>
                                    <td>{contrato.numero_contrato}</td>
                                    <td>{contrato.cliente_nome || 'N/A'}</td>
                                    <td>{quantidadeParcelas}</td>
                                    <td>{valorPorParcelaTexto}</td>
                                    <td>{proximoVencimentoFormatado}</td>
                                    <td>{formatCurrency(valorTotal)}</td>
                                  </tr>
                                );
                              } else {
                                // Modo mes-ano ou data
                                return (
                                  <tr key={contrato.id}>
                                    <td>{contrato.numero_contrato}</td>
                                    <td>{contrato.cliente_nome || 'N/A'}</td>
                                    <td>{contrato.quantidade_boletos_preview || 0}</td>
                                    <td>{formatCurrency(contrato.valor_total_preview || 0)}</td>
                                  </tr>
                                );
                              }
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </>
                )}

                {previewData.contratos.length === 0 && (
                  <div className="preview-empty">
                    <p>
                      {modoGeracao === 'contrato' && 'Selecione os filtros para visualizar o resumo da geração'}
                      {modoGeracao === 'mes-ano' && (!mes || !ano) && 'Selecione o mês e ano para visualizar o resumo'}
                      {modoGeracao === 'mes-ano' && mes && ano && 'Nenhum boleto será gerado para o período selecionado'}
                      {modoGeracao === 'data' && !dataInicio && !dataFim && 'Selecione pelo menos uma data para visualizar o resumo'}
                      {modoGeracao === 'data' && (dataInicio || dataFim) && 'Nenhum boleto será gerado para o intervalo selecionado'}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="form-actions">
            <button
              className="btn-secondary"
              onClick={handleCloseGerarModal}
              disabled={isGerando}
            >
              Cancelar
            </button>
            <button
              className="btn-primary"
              onClick={handleGerarBoletos}
              disabled={isGerando}
            >
              {isGerando ? 'Gerando...' : 'Gerar Boletos'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Modal Liquidar Boleto */}
      <Modal
        isOpen={isLiquidarModalOpen}
        onClose={handleCloseLiquidarModal}
        title="Liquidar Boleto"
        size="medium"
        onRequestClose={handleCloseLiquidarModal}
      >
        {boletoParaLiquidar && (
          <div className="liquidar-boleto-form">
            <div className="boleto-info-card">
              <h4>Informações do Boleto</h4>
              <div className="info-grid">
                <div className="info-item">
                  <label>Número do Boleto:</label>
                  <span>{boletoParaLiquidar.numero_boleto}</span>
                </div>
                <div className="info-item">
                  <label>Parcela:</label>
                  <span>{boletoParaLiquidar.parcela}</span>
                </div>
                <div className="info-item">
                  <label>Valor:</label>
                  <span className="valor-destaque">{formatCurrency(boletoParaLiquidar.valor_parcela)}</span>
                </div>
                <div className="info-item">
                  <label>Vencimento:</label>
                  <span>{formatDate(boletoParaLiquidar.data_vencimento)}</span>
                </div>
                <div className="info-item">
                  <label>Status Atual:</label>
                  <span className={`status-badge status-${boletoParaLiquidar.status}`}>
                    {boletoParaLiquidar.status}
                  </span>
                </div>
              </div>
            </div>

            <div className="form-section">
              <label>
                <strong>Data de Pagamento <span className="required">*</span></strong>
                <input
                  type="date"
                  value={dataPagamento}
                  onChange={(e) => setDataPagamento(e.target.value)}
                  required
                  max={new Date().toISOString().split('T')[0]}
                />
                <small>Data em que o boleto foi pago</small>
              </label>
            </div>

            <div className="form-section">
              <label>
                <strong>Observações</strong>
                <textarea
                  value={observacoes}
                  onChange={(e) => setObservacoes(e.target.value)}
                  placeholder="Observações sobre o pagamento (opcional)"
                  rows={4}
                />
                <small>Informações adicionais sobre a liquidação (ex: forma de pagamento, referência, etc.)</small>
              </label>
            </div>

            <div className="form-actions">
              <button
                type="button"
                className="btn-secondary"
                onClick={handleCloseLiquidarModal}
                disabled={isLiquidando}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="btn-primary"
                onClick={handleLiquidarBoleto}
                disabled={isLiquidando || !dataPagamento}
              >
                {isLiquidando ? 'Liquidando...' : 'Confirmar Liquidação'}
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Modal Confirmar Exclusão */}
      <ConfirmModal
        isOpen={deleteId !== null}
        title="Excluir Boleto"
        message={`Tem certeza que deseja excluir o boleto ${deleteId}? Esta ação não pode ser desfeita.`}
        confirmText="Excluir"
        cancelText="Cancelar"
        onConfirm={handleDelete}
        onClose={() => setDeleteId(null)}
        variant="danger"
        isLoading={removeMutation.isPending}
      />

      {/* Modal Cancelar Boletos */}
      <Modal
        isOpen={isCancelarModalOpen}
        onClose={() => setIsCancelarModalOpen(false)}
        title="Cancelar Boletos"
        size="large"
        onRequestClose={() => setIsCancelarModalOpen(false)}
      >
        <div className="cancelar-boletos-container">
          {/* Seção de Filtros */}
          <div className="filters-section">
            <h3>Filtros</h3>
            <div className="filter-group">
              <label>Status:</label>
              <select
                value={filtersCancelar.status || ''}
                onChange={(e) => handleFilterChangeCancelar('status', e.target.value)}
              >
                <option value="">Todos</option>
                <option value="aberto">Aberto</option>
                <option value="liquidado">Liquidado (CNAB)</option>
                <option value="baixado">Baixado (Manual)</option>
                <option value="cancelado">Cancelado</option>
                <option value="vencido">Vencido</option>
              </select>
            </div>
            <div className="filter-group">
              <label>Contrato:</label>
              <select
                value={filtersCancelar.contrato_id || ''}
                onChange={(e) => handleFilterChangeCancelar('contrato_id', e.target.value)}
              >
                <option value="">Todos</option>
                {contratos.map((contrato) => (
                  <option key={contrato.id} value={contrato.id}>
                    {contrato.numero_contrato} - {contrato.cliente_nome || 'Sem nome'}
                  </option>
                ))}
              </select>
            </div>
            <div className="filter-group">
              <label>Cliente:</label>
              <select
                value={filtersCancelar.cliente_id || ''}
                onChange={(e) => handleFilterChangeCancelar('cliente_id', e.target.value)}
              >
                <option value="">Todos</option>
                {contratos
                  .filter((c, index, self) => self.findIndex((t) => t.cliente_id === c.cliente_id) === index)
                  .map((contrato) => (
                    <option key={contrato.cliente_id} value={contrato.cliente_id}>
                      {contrato.cliente_nome || `Cliente ${contrato.cliente_id}`}
                    </option>
                  ))}
              </select>
            </div>
            <div className="filter-group">
              <label>Vencimento Início:</label>
              <input
                type="date"
                value={filtersCancelar.data_vencimento_inicio || ''}
                onChange={(e) => handleFilterChangeCancelar('data_vencimento_inicio', e.target.value)}
              />
            </div>
            <div className="filter-group">
              <label>Vencimento Fim:</label>
              <input
                type="date"
                value={filtersCancelar.data_vencimento_fim || ''}
                onChange={(e) => handleFilterChangeCancelar('data_vencimento_fim', e.target.value)}
              />
            </div>
            <button
              className="btn-secondary"
              onClick={() => {
                setFiltersCancelar({});
                setSearchQueryCancelar('');
              }}
            >
              Limpar Filtros
            </button>
          </div>

          {/* Seção de Busca */}
          <SearchBar
            placeholder="Buscar por número do boleto, nosso número ou parcela..."
            onSearch={setSearchQueryCancelar}
          />

          {/* Seção de Lista */}
          <div className="cancelar-boletos-list">
            <h3>Boletos Encontrados ({filteredBoletosCancelar.length})</h3>
            {filteredBoletosCancelar.length === 0 ? (
              <p className="empty-message">Nenhum boleto encontrado com os filtros selecionados</p>
            ) : (
              <div className="table-container">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th style={{ width: '50px' }}>
                        <input
                          type="checkbox"
                          checked={boletosSelecionadosCancelar.size === filteredBoletosCancelar.length && filteredBoletosCancelar.length > 0}
                          onChange={toggleTodosBoletos}
                          title={boletosSelecionadosCancelar.size === filteredBoletosCancelar.length ? "Desselecionar todos" : "Selecionar todos"}
                        />
                      </th>
                      <th>Número</th>
                      <th>Cliente</th>
                      <th>Parcela</th>
                      <th>Valor</th>
                      <th>Vencimento</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredBoletosCancelar.map((boleto) => (
                      <tr key={boleto.id} className={`cancelavel ${boletosSelecionadosCancelar.has(boleto.id) ? 'selecionado' : ''}`}>
                        <td style={{ width: '50px' }}>
                          <input
                            type="checkbox"
                            checked={boletosSelecionadosCancelar.has(boleto.id)}
                            onChange={() => toggleBoletoSelecionado(boleto.id)}
                          />
                        </td>
                        <td>{boleto.numero_boleto}</td>
                        <td>{boleto.cliente_nome || '-'}</td>
                        <td>{boleto.parcela}</td>
                        <td>{formatCurrency(boleto.valor_parcela)}</td>
                        <td>{formatDate(boleto.data_vencimento)}</td>
                        <td>
                          <span className={`status-badge status-${boleto.status}`}>
                            {boleto.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Seção de Ações */}
          <div className="form-actions">
            {boletosSelecionadosCancelar.size > 0 && (
              <div style={{ marginRight: 'auto' }}>
                <strong>{boletosSelecionadosCancelar.size} boleto(s) selecionado(s)</strong>
              </div>
            )}
            <button
              type="button"
              className="btn-secondary"
              onClick={() => {
                setIsCancelarModalOpen(false);
                limparSelecaoBoletos();
              }}
              disabled={isGerando}
            >
              Fechar
            </button>
            <button
              type="button"
              className="btn-danger"
              onClick={() => {
                const boletosSelecionados = filteredBoletosCancelar.filter(b => boletosSelecionadosCancelar.has(b.id));
                handleCancelarMultiplos(boletosSelecionados);
              }}
              disabled={isGerando || boletosSelecionadosCancelar.size === 0}
            >
              {isGerando ? 'Cancelando...' : `Cancelar ${boletosSelecionadosCancelar.size} Boleto(s)`}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

