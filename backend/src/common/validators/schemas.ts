/**
 * Schemas Zod para Validação de Payloads
 * 
 * Centralize todos os schemas de validação aqui para reutilizar em toda a aplicação.
 * Usar em controllers e services para validar dados de entrada.
 * 
 * Benefícios:
 * - Type safety (Zod infere tipos automaticamente)
 * - Mensagens de erro claras
 * - Validação consistente em todo o backend
 * - Facilita manutenção (um só lugar para mudar regras)
 */

import { z } from 'zod';

// ============================================================================
// BACKUP SCHEMAS
// ============================================================================

export const RestoreBackupSchema = z.object({
  nome: z
    .string()
    .min(1, 'Nome do backup não pode estar vazio')
    .refine(
      (nome) => !nome.includes('..') && !nome.includes('/') && !nome.includes('\\'),
      'Nome de backup contém caracteres inválidos'
    ),
});

export type RestoreBackupPayload = z.infer<typeof RestoreBackupSchema>;

// ============================================================================
// CNAB SCHEMAS
// ============================================================================

export const CreateRemessaSchema = z.object({
  boletoIds: z
    .array(z.number().positive())
    .min(1, 'Deve haver pelo menos um boleto na remessa'),
  dataGeracao: z.string().optional(),
  descricao: z.string().optional(),
});

export type CreateRemessaPayload = z.infer<typeof CreateRemessaSchema>;

// ============================================================================
// BOLETO SCHEMAS
// ============================================================================

export const UpdateBoletoSchema = z.object({
  status: z.enum(['aberto', 'liquidado', 'baixado', 'cancelado', 'vencido']).optional(),
  observacoes: z.string().optional(),
});

export type UpdateBoletoPayload = z.infer<typeof UpdateBoletoSchema>;

// ============================================================================
// CLIENTE SCHEMAS
// ============================================================================

export const CreateClienteSchema = z.object({
  nome: z
    .string()
    .min(3, 'Nome deve ter no mínimo 3 caracteres'),
  email: z
    .string()
    .email('Email inválido'),
  telefone: z.string().optional(),
  documento: z
    .string()
    .regex(/^\d{3}\.\d{3}\.\d{3}-\d{2}$|^\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}$/, 'Documento deve ser válido'),
});

export type CreateClientePayload = z.infer<typeof CreateClienteSchema>;

export const UpdateClienteSchema = CreateClienteSchema.partial();

export type UpdateClientePayload = z.infer<typeof UpdateClienteSchema>;

// ============================================================================
// CONTRATO SCHEMAS
// ============================================================================

export const CreateContratoSchema = z.object({
  numero: z
    .string()
    .min(1, 'Número não pode estar vazio'),
  cliente_id: z.number().positive(),
  valor_total: z.number().positive('Valor total deve ser maior que zero'),
  data_inicio: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Data deve estar no formato YYYY-MM-DD'),
  observacoes: z.string().optional(),
});

export type CreateContratoPayload = z.infer<typeof CreateContratoSchema>;

export const UpdateContratoSchema = CreateContratoSchema.partial();

export type UpdateContratoPayload = z.infer<typeof UpdateContratoSchema>;

// ============================================================================
// RETORNO CNAB SCHEMAS
// ============================================================================

export const ProcessRetornoSchema = z.object({
  arquivo: z
    .object({
      buffer: z.instanceof(Buffer),
      originalname: z.string(),
      mimetype: z.string().optional(),
      size: z.number().positive(),
    })
    .refine((arquivo) => arquivo !== null && arquivo !== undefined, {
      message: 'Arquivo de retorno é obrigatório',
    }),
});

export type ProcessRetornoPayload = z.infer<typeof ProcessRetornoSchema>;

// ============================================================================
// EXPORTAÇÃO SCHEMAS
// ============================================================================

export const ExportarBoletosSchema = z.object({
  formato: z.enum(['xlsx', 'csv']),
  filtros: z
    .object({
      status: z.enum(['aberto', 'liquidado', 'baixado', 'cancelado', 'vencido']).optional(),
      data_inicio: z.string().optional(),
      data_fim: z.string().optional(),
    })
    .optional(),
});

export type ExportarBoletosPayload = z.infer<typeof ExportarBoletosSchema>;

// ============================================================================
// FUNÇÃO AUXILIAR PARA VALIDAÇÃO
// ============================================================================

/**
 * Valida um payload contra um schema Zod
 * Lança erro se inválido
 * 
 * @param schema - Schema Zod para validação
 * @param data - Dados a validar
 * @returns Dados validados (type-safe)
 * @throws Error se validação falhar
 * 
 * @example
 * const payload = validatePayload(CreateClienteSchema, req.body);
 * // payload tem tipo CreateClientePayload, garantido pelo TypeScript
 */
export function validatePayload<T>(schema: z.ZodSchema<T>, data: unknown): T {
  try {
    return schema.parse(data);
  } catch (error) {
    if (error instanceof z.ZodError) {
      const messages = error.issues
        .map((e) => `${e.path.join('.')}: ${e.message}`)
        .join('; ');
      throw new Error(`Validação falhou: ${messages}`);
    }
    throw error;
  }
}
