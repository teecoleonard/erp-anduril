import { z } from 'zod';

export const contratoSchema = z.object({
  id: z.number().int().optional(),
  numero_contrato: z.string().min(1, 'Número do contrato é obrigatório').max(50, 'Número do contrato deve ter no máximo 50 caracteres'),
  cliente_id: z.number().int().min(1, 'Cliente é obrigatório'),
  terreno_id: z.number().int().min(1, 'Terreno é obrigatório'),
  valor_total: z.number().min(0.01, 'Valor total deve ser maior que zero'),
  valor_entrada: z.number().min(0, 'Valor entrada deve ser maior ou igual a zero').optional(),
  quantidade_parcelas: z.number().int().min(0, 'Quantidade de parcelas deve ser 0 ou mais'),
  taxa: z.preprocess(
    (val) => (val === '' || val === null || val === undefined || (typeof val === 'number' && isNaN(val)) ? undefined : val),
    z.number().min(0, 'Taxa deve ser maior ou igual a zero').optional()
  ),
  corretor: z.string().optional(),
  data_assinatura: z.string().min(1, 'Data de assinatura é obrigatória'),
  mes_inicio_pagamento: z.preprocess(
    (val) => (val === '' || val === null || val === undefined || (typeof val === 'number' && isNaN(val)) ? undefined : val),
    z.number().int().min(1, 'Mês deve estar entre 1 e 12').max(12, 'Mês deve estar entre 1 e 12').optional()
  ),
  ano_inicio_pagamento: z.preprocess(
    (val) => (val === '' || val === null || val === undefined || (typeof val === 'number' && isNaN(val)) ? undefined : val),
    z.number().int().min(1900, 'Ano de início de pagamento inválido').optional()
  ),
  // ✅ REMOVIDO: data_vencimento - agora calculada automaticamente pelo backend
  indice_de_reajuste: z.number().min(0, 'Índice de reajuste deve ser maior ou igual a zero').optional(),
  data_do_ultimo_reajuste: z.string().optional(),
  primeira_parcela: z.number().min(0, 'Primeira parcela deve ser maior ou igual a zero').optional(),
  contrato_especial: z.boolean().optional(),
  // ✅ NOVO: dia_do_vencimento agora é obrigatório
  dia_do_vencimento: z.number().int().min(1, 'Dia deve estar entre 1 e 31').max(31, 'Dia deve estar entre 1 e 31'),
  // ✅ NOVO: Marcar contratos antigos importados
  é_contrato_antigo: z.boolean().optional(),
  // ✅ NOVO: Data de vencimento manual (só para contratos antigos)
  data_vencimento: z.string().optional(),
  // ✨ NOVO: Flag para contrato pago à vista (sem parcelamento, nasce finalizado)
  pago_a_vista: z.boolean().optional(),
  status: z.enum(['ativo', 'inativo', 'cancelado', 'finalizado', 'inadimplente', 'a_vencer', 'vencido']).optional(),
}).refine((data) => {
  if ((data.mes_inicio_pagamento === undefined) !== (data.ano_inicio_pagamento === undefined)) {
    return false;
  }
  return true;
}, {
  message: 'Informe mês e ano da carência',
  path: ['mes_inicio_pagamento'],
}).refine((data) => {
  if (data.valor_entrada !== undefined && data.valor_entrada >= data.valor_total) {
    return false;
  }
  return true;
}, {
  message: 'Valor de entrada não pode ser maior ou igual ao valor total',
  path: ['valor_entrada'],
}).refine((data) => {
  // Se não é pago à vista, deve ter pelo menos 1 parcela
  if (!data.pago_a_vista && (!data.quantidade_parcelas || data.quantidade_parcelas < 1)) {
    return false;
  }
  return true;
}, {
  message: 'Quantidade de parcelas deve ser maior que zero',
  path: ['quantidade_parcelas'],
}).refine((data) => {
  // Contratos antigos devem ter data_vencimento informada
  if (data.é_contrato_antigo === true && (!data.data_vencimento || data.data_vencimento.trim() === '')) {
    return false;
  }
  return true;
}, {
  message: 'Contratos antigos devem ter data de vencimento informada',
  path: ['data_vencimento'],
});

export type ContratoFormData = z.infer<typeof contratoSchema>;

