import { z } from 'zod';

export const terrenoSchema = z.object({
  matricula: z.string().optional(),
  descricao: z.string().optional(),
  lote: z.string().optional(),
  quadra: z.string().optional(),
  area: z.number().min(0, 'Área deve ser maior ou igual a zero').optional(),
  logradouro: z.string().optional(),
  preco: z.number().min(0, 'Preço deve ser maior ou igual a zero'),
  custo: z.number().min(0, 'Custo deve ser maior ou igual a zero').optional(),
  condicoes_pagamento: z.string().optional(),
  status: z.enum(['disponivel', 'reservado', 'vendido']).optional(),
});

export type TerrenoFormData = z.infer<typeof terrenoSchema>;
