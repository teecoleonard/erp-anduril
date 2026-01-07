import { z } from 'zod';

export const terrenoSchema = z.object({
  codigo: z.string().min(1, 'Código é obrigatório'),
  descricao: z.string().optional(),
  metros: z.number().min(0.01, 'Metros deve ser maior que zero'),
  valor_bruto: z.number().min(0, 'Valor bruto deve ser maior ou igual a zero'),
  valor_nominal: z.number().min(0, 'Valor nominal deve ser maior ou igual a zero'),
  valor_entrada: z.number().min(0, 'Valor entrada deve ser maior ou igual a zero').optional(),
  quantidade_parcelas: z.number().int().min(1, 'Quantidade de parcelas deve ser maior que zero').optional(),
  correcao: z.number().min(0, 'Correção deve ser maior ou igual a zero').optional(),
  condicoes_pagamento: z.string().optional(),
  status: z.enum(['disponivel', 'reservado', 'vendido']).optional(),
});

export type TerrenoFormData = z.infer<typeof terrenoSchema>;

