import { z } from 'zod';
import { cpfCnpjSchema, cpfSchema, emailSchema, cepSchema } from '../utils/validators';

export const cadastroContratualSchema = z.object({
  nome_completo: z.string().min(3, 'Nome completo deve ter pelo menos 3 caracteres'),
  nacionalidade: z.string().optional(),
  estado_civil: z.string().optional(),
  profissao: z.string().optional(),
  data_de_nascimento: z.string().optional(),
  naturalidade: z.string().optional(),
  nome_do_pai: z.string().optional(),
  nome_da_mae: z.string().optional(),
  rg: z.string().optional(),
  orgao_emissor: z.string().optional(),
  cpf_cnpj: cpfCnpjSchema,
  endereco_completo: z.string().optional(),
  bairro: z.string().optional(),
  cidade: z.string().optional(),
  uf: z.string().max(2, 'UF deve ter 2 caracteres').optional(),
  cep: cepSchema.optional().or(z.literal('')),
  email: emailSchema.optional().or(z.literal('')),
  telefone: z.string().optional(),
  // Dados do cônjuge
  nome_do_conjuge: z.string().optional(),
  data_do_casamento: z.string().optional(),
  regime_de_bens: z.string().optional(),
  livro_do_casamento: z.string().optional(),
  folhas: z.string().optional(),
  termo_matricula: z.string().optional(),
  cartorio_do_casamento: z.string().optional(),
  regime_diferente_de_comunhao_parcial: z.boolean().optional(),
  escritura_de_pacto_antenupcial: z.boolean().optional(),
  dados_de_registro_do_pacto: z.string().optional(),
  uniao_estavel: z.boolean().optional(),
  dados_da_escritura_publica_de_uniao_estavel: z.string().optional(),
  cpf_do_conjuge_companheiro: cpfSchema.optional().or(z.literal('')),
  rg_do_conjuge_companheiro: z.string().optional(),
  orgao_emissor_do_conjuge_companheiro: z.string().optional(),
  profissao_do_conjuge_companheiro: z.string().optional(),
  data_de_nascimento_do_conjuge_companheiro: z.string().optional(),
  naturalidade_do_conjuge_companheiro: z.string().optional(),
  email_do_conjuge_companheiro: emailSchema.optional().or(z.literal('')),
  telefone_do_conjuge_companheiro: z.string().optional(),
}).superRefine((data, ctx) => {
  // Validação condicional: se estado civil for casado ou uniao_estavel, nome_do_conjuge é obrigatório
  if ((data.estado_civil === 'casado' || data.estado_civil === 'uniao_estavel')) {
    if (!data.nome_do_conjuge || data.nome_do_conjuge.trim() === '') {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Nome do cônjuge/companheiro é obrigatório para casados ou união estável',
        path: ['nome_do_conjuge'],
      });
    }
  }
});

export type CadastroContratualFormData = z.infer<typeof cadastroContratualSchema>;

