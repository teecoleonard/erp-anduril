import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { CreateCadastroContratualDto } from './dto/create-cadastro-contratual.dto';
import { UpdateCadastroContratualDto } from './dto/update-cadastro-contratual.dto';
import { validarCPF, validarCNPJ, validarCPFouCNPJ } from '../common/validators/cpf-cnpj.validator';

export interface CadastroContratual {
  id: number;
  nome_completo: string;
  nacionalidade?: string;
  estado_civil?: string;
  profissao?: string;
  data_de_nascimento?: string;
  naturalidade?: string;
  nome_do_pai?: string;
  nome_da_mae?: string;
  rg?: string;
  orgao_emissor?: string;
  cpf_cnpj: string;
  endereco_completo?: string;
  bairro?: string;
  cidade?: string;
  uf?: string;
  cep?: string;
  email?: string;
  telefone?: string;
  // Dados do cônjuge
  nome_do_conjuge?: string;
  data_do_casamento?: string;
  regime_de_bens?: string;
  livro_do_casamento?: string;
  folhas?: string;
  termo_matricula?: string;
  cartorio_do_casamento?: string;
  regime_diferente_de_comunhao_parcial?: boolean;
  escritura_de_pacto_antenupcial?: boolean;
  dados_de_registro_do_pacto?: string;
  uniao_estavel?: boolean;
  dados_da_escritura_publica_de_uniao_estavel?: string;
  cpf_do_conjuge_companheiro?: string;
  rg_do_conjuge_companheiro?: string;
  orgao_emissor_do_conjuge_companheiro?: string;
  profissao_do_conjuge_companheiro?: string;
  data_de_nascimento_do_conjuge_companheiro?: string;
  naturalidade_do_conjuge_companheiro?: string;
  email_do_conjuge_companheiro?: string;
  telefone_do_conjuge_companheiro?: string;
  created_at: string;
  updated_at: string;
}

// Interface de compatibilidade (mantida para não quebrar código existente)
export interface Cliente {
  id: number;
  nome: string;
  cpf: string;
  email?: string;
  telefone?: string;
  endereco?: string;
  cidade?: string;
  estado?: string;
  cep?: string;
  created_at: string;
  updated_at: string;
}

@Injectable()
export class CadastroContratualService {
  constructor(private readonly databaseService: DatabaseService) {}

  async create(createDto: CreateCadastroContratualDto): Promise<CadastroContratual> {
    const db = this.databaseService.getDb();
    
    console.log('[DEBUG] Criando novo cadastro contratual');
    console.log('[DEBUG] Nome:', createDto.nome_completo);
    console.log('[DEBUG] CPF/CNPJ:', createDto.cpf_cnpj);

    // Nota: A validação de CPF/CNPJ é feita pelo ValidationPipe através do decorator @IsCPFouCNPJ()
    // no DTO. O ValidationPipe sempre valida antes de chamar o serviço e lança BadRequestException
    // automaticamente se a validação falhar. Em uso normal da API, CPF/CNPJ inválido nunca chegará
    // aqui. A validação abaixo é mantida apenas como segurança adicional caso o serviço seja
    // chamado diretamente (bypassando o ValidationPipe), mas em produção isso não deve acontecer.
    if (!validarCPFouCNPJ(createDto.cpf_cnpj)) {
      const documentoLimpo = createDto.cpf_cnpj.replace(/\D/g, '');
      const mensagemErro = documentoLimpo.length === 11
        ? 'CPF inválido. Verifique os dígitos verificadores.'
        : documentoLimpo.length === 14
        ? 'CNPJ inválido. Verifique os dígitos verificadores.'
        : 'CPF ou CNPJ inválido. Verifique os dígitos verificadores.';
      console.log('[DEBUG] CPF/CNPJ inválido na criação');
      throw new BadRequestException(mensagemErro);
    }

    // Validar CPF/CNPJ duplicado
    const exists = db
      .prepare('SELECT id FROM cadastro_contratual WHERE cpf_cnpj = ?')
      .get(createDto.cpf_cnpj);

    if (exists) {
      console.log('[DEBUG] CPF/CNPJ duplicado encontrado na criação');
      throw new ConflictException('CPF/CNPJ já cadastrado');
    }

    // Validar dados do cônjuge se estado civil for casado ou união estável
    if (createDto.estado_civil === 'casado' || createDto.estado_civil === 'uniao_estavel') {
      if (!createDto.nome_do_conjuge) {
        throw new BadRequestException(
          'Nome do cônjuge/companheiro é obrigatório para casados ou união estável',
        );
      }
    }

    // Preparar campos e valores para inserção
    const campos: string[] = [];
    const valores: any[] = [];

    // Dados básicos
    campos.push('nome_completo');
    valores.push(createDto.nome_completo);
    campos.push('nacionalidade');
    valores.push(createDto.nacionalidade || 'BR');
    if (createDto.estado_civil) {
      campos.push('estado_civil');
      valores.push(createDto.estado_civil);
    }
    if (createDto.profissao) {
      campos.push('profissao');
      valores.push(createDto.profissao);
    }
    if (createDto.data_de_nascimento) {
      campos.push('data_de_nascimento');
      valores.push(createDto.data_de_nascimento);
    }
    if (createDto.naturalidade) {
      campos.push('naturalidade');
      valores.push(createDto.naturalidade);
    }
    if (createDto.nome_do_pai) {
      campos.push('nome_do_pai');
      valores.push(createDto.nome_do_pai);
    }
    if (createDto.nome_da_mae) {
      campos.push('nome_da_mae');
      valores.push(createDto.nome_da_mae);
    }
    if (createDto.rg) {
      campos.push('rg');
      valores.push(createDto.rg);
    }
    if (createDto.orgao_emissor) {
      campos.push('orgao_emissor');
      valores.push(createDto.orgao_emissor);
    }
    campos.push('cpf_cnpj');
    valores.push(createDto.cpf_cnpj);

    // Endereço
    if (createDto.endereco_completo) {
      campos.push('endereco_completo');
      valores.push(createDto.endereco_completo);
    }
    if (createDto.bairro) {
      campos.push('bairro');
      valores.push(createDto.bairro);
    }
    if (createDto.cidade) {
      campos.push('cidade');
      valores.push(createDto.cidade);
    }
    if (createDto.uf) {
      campos.push('uf');
      valores.push(createDto.uf);
    }
    if (createDto.cep) {
      campos.push('cep');
      valores.push(createDto.cep);
    }
    if (createDto.email) {
      campos.push('email');
      valores.push(createDto.email);
    }
    if (createDto.telefone) {
      campos.push('telefone');
      valores.push(createDto.telefone);
    }

    // Dados do cônjuge
    if (createDto.nome_do_conjuge) {
      campos.push('nome_do_conjuge');
      valores.push(createDto.nome_do_conjuge);
    }
    if (createDto.data_do_casamento) {
      campos.push('data_do_casamento');
      valores.push(createDto.data_do_casamento);
    }
    if (createDto.regime_de_bens) {
      campos.push('regime_de_bens');
      valores.push(createDto.regime_de_bens);
    }
    if (createDto.livro_do_casamento) {
      campos.push('livro_do_casamento');
      valores.push(createDto.livro_do_casamento);
    }
    if (createDto.folhas) {
      campos.push('folhas');
      valores.push(createDto.folhas);
    }
    if (createDto.termo_matricula) {
      campos.push('termo_matricula');
      valores.push(createDto.termo_matricula);
    }
    if (createDto.cartorio_do_casamento) {
      campos.push('cartorio_do_casamento');
      valores.push(createDto.cartorio_do_casamento);
    }
    if (createDto.regime_diferente_de_comunhao_parcial !== undefined) {
      campos.push('regime_diferente_de_comunhao_parcial');
      valores.push(createDto.regime_diferente_de_comunhao_parcial ? 'sim' : 'nao');
    }
    if (createDto.escritura_de_pacto_antenupcial !== undefined) {
      campos.push('escritura_de_pacto_antenupcial');
      valores.push(createDto.escritura_de_pacto_antenupcial ? 'sim' : 'nao');
    }
    if (createDto.dados_de_registro_do_pacto) {
      campos.push('dados_de_registro_do_pacto');
      valores.push(createDto.dados_de_registro_do_pacto);
    }
    if (createDto.uniao_estavel !== undefined) {
      campos.push('uniao_estavel');
      valores.push(createDto.uniao_estavel ? 'sim' : 'nao');
    }
    if (createDto.dados_da_escritura_publica_de_uniao_estavel) {
      campos.push('dados_da_escritura_publica_de_uniao_estavel');
      valores.push(createDto.dados_da_escritura_publica_de_uniao_estavel);
    }
    if (createDto.cpf_do_conjuge_companheiro) {
      campos.push('cpf_do_conjuge_companheiro');
      valores.push(createDto.cpf_do_conjuge_companheiro);
    }
    if (createDto.rg_do_conjuge_companheiro) {
      campos.push('rg_do_conjuge_companheiro');
      valores.push(createDto.rg_do_conjuge_companheiro);
    }
    if (createDto.orgao_emissor_do_conjuge_companheiro) {
      campos.push('orgao_emissor_do_conjuge_companheiro');
      valores.push(createDto.orgao_emissor_do_conjuge_companheiro);
    }
    if (createDto.profissao_do_conjuge_companheiro) {
      campos.push('profissao_do_conjuge_companheiro');
      valores.push(createDto.profissao_do_conjuge_companheiro);
    }
    if (createDto.data_de_nascimento_do_conjuge_companheiro) {
      campos.push('data_de_nascimento_do_conjuge_companheiro');
      valores.push(createDto.data_de_nascimento_do_conjuge_companheiro);
    }
    if (createDto.naturalidade_do_conjuge_companheiro) {
      campos.push('naturalidade_do_conjuge_companheiro');
      valores.push(createDto.naturalidade_do_conjuge_companheiro);
    }
    if (createDto.email_do_conjuge_companheiro) {
      campos.push('email_do_conjuge_companheiro');
      valores.push(createDto.email_do_conjuge_companheiro);
    }
    if (createDto.telefone_do_conjuge_companheiro) {
      campos.push('telefone_do_conjuge_companheiro');
      valores.push(createDto.telefone_do_conjuge_companheiro);
    }

    // Inserir no banco
    const placeholders = campos.map(() => '?').join(', ');
    const result = db
      .prepare(`INSERT INTO cadastro_contratual (${campos.join(', ')}) VALUES (${placeholders})`)
      .run(...valores);

    // Criar cadastro simplificado automaticamente
    await this.criarCadastroSimplificado(result.lastInsertRowid as number);

    // Buscar e retornar cadastro criado
    return await this.findOne(result.lastInsertRowid as number);
  }

  async findAll(): Promise<CadastroContratual[]> {
    const db = this.databaseService.getDb();
    const cadastros = db
      .prepare('SELECT * FROM cadastro_contratual ORDER BY nome_completo ASC')
      .all() as CadastroContratual[];

    return cadastros.map(c => this.convertStringBooleansToBoolean(c));
  }

  async findOne(id: number): Promise<CadastroContratual> {
    const db = this.databaseService.getDb();
    const cadastro = db
      .prepare('SELECT * FROM cadastro_contratual WHERE id = ?')
      .get(id) as CadastroContratual | undefined;

    if (!cadastro) {
      throw new NotFoundException(`Cadastro contratual com ID ${id} não encontrado`);
    }

    // Converter campos de 'sim'/'nao' para boolean
    return this.convertStringBooleansToBoolean(cadastro);
  }

  private convertStringBooleansToBoolean(cadastro: any): CadastroContratual {
    console.log('[DEBUG] Convertendo strings booleanas para boolean');
    console.log('[DEBUG]   regime_diferente_de_comunhao_parcial (raw):', cadastro.regime_diferente_de_comunhao_parcial);
    console.log('[DEBUG]   escritura_de_pacto_antenupcial (raw):', cadastro.escritura_de_pacto_antenupcial);
    console.log('[DEBUG]   uniao_estavel (raw):', cadastro.uniao_estavel);
    
    const converted = {
      ...cadastro,
      regime_diferente_de_comunhao_parcial: cadastro.regime_diferente_de_comunhao_parcial === 'sim',
      escritura_de_pacto_antenupcial: cadastro.escritura_de_pacto_antenupcial === 'sim',
      uniao_estavel: cadastro.uniao_estavel === 'sim',
    };
    
    console.log('[DEBUG]   regime_diferente_de_comunhao_parcial (convertido):', converted.regime_diferente_de_comunhao_parcial);
    console.log('[DEBUG]   escritura_de_pacto_antenupcial (convertido):', converted.escritura_de_pacto_antenupcial);
    console.log('[DEBUG]   uniao_estavel (convertido):', converted.uniao_estavel);
    
    return converted;
  }

  async update(id: number, updateDto: UpdateCadastroContratualDto): Promise<CadastroContratual> {
    // Validar existência
    await this.findOne(id);

    const db = this.databaseService.getDb();

    // Se CPF/CNPJ está sendo atualizado, validar
    if (updateDto.cpf_cnpj) {
      console.log('\n🔍 [CPF] Recebido:', updateDto.cpf_cnpj);
      
      if (!validarCPFouCNPJ(updateDto.cpf_cnpj)) {
        console.log('❌ [CPF] FALHOU na validação de dígitos');
        const documentoLimpo = updateDto.cpf_cnpj.replace(/\D/g, '');
        const mensagemErro = documentoLimpo.length === 11
          ? 'CPF inválido. Verifique os dígitos verificadores.'
          : documentoLimpo.length === 14
          ? 'CNPJ inválido. Verifique os dígitos verificadores.'
          : 'CPF ou CNPJ inválido. Verifique os dígitos verificadores.';
        throw new BadRequestException(mensagemErro);
      }
      console.log('✅ [CPF] Validação de dígitos OK');

      // Validar CPF/CNPJ duplicado (comparar sem formatação para evitar problemas)
      const documentoNovoLimpo = updateDto.cpf_cnpj.replace(/\D/g, '');
      const cadastroAtual = await this.findOne(id);
      const documentoAtualLimpo = cadastroAtual.cpf_cnpj.replace(/\D/g, '');
      
      console.log('📊 [CPF] Novo:', documentoNovoLimpo, '| Antigo:', documentoAtualLimpo);
      
      // Se o CPF mudou, verificar se já existe outro registro com esse CPF
      if (documentoNovoLimpo !== documentoAtualLimpo) {
        console.log('⚠️  [CPF] Alterado - checando duplicata...');
        const exists = db
          .prepare('SELECT id FROM cadastro_contratual WHERE cpf_cnpj = ? AND id != ?')
          .get(updateDto.cpf_cnpj, id);

        if (exists) {
          console.log('❌ [CPF] Duplicado encontrado!');
          throw new ConflictException('CPF/CNPJ já cadastrado para outro cadastro');
        }
        console.log('✅ [CPF] Sem duplicatas');
      } else {
        console.log('✅ [CPF] Não alterado - permitindo edição');
      }
    }

    // Construir query de atualização dinamicamente
    const fields: string[] = [];
    const values: any[] = [];

    // Mapear todos os campos possíveis
    const camposMap: Record<string, any> = {
      nome_completo: updateDto.nome_completo,
      nacionalidade: updateDto.nacionalidade,
      estado_civil: updateDto.estado_civil,
      profissao: updateDto.profissao,
      data_de_nascimento: updateDto.data_de_nascimento,
      naturalidade: updateDto.naturalidade,
      nome_do_pai: updateDto.nome_do_pai,
      nome_da_mae: updateDto.nome_da_mae,
      rg: updateDto.rg,
      orgao_emissor: updateDto.orgao_emissor,
      cpf_cnpj: updateDto.cpf_cnpj,
      endereco_completo: updateDto.endereco_completo,
      bairro: updateDto.bairro,
      cidade: updateDto.cidade,
      uf: updateDto.uf,
      cep: updateDto.cep,
      email: updateDto.email,
      telefone: updateDto.telefone,
      nome_do_conjuge: updateDto.nome_do_conjuge,
      data_do_casamento: updateDto.data_do_casamento,
      regime_de_bens: updateDto.regime_de_bens,
      livro_do_casamento: updateDto.livro_do_casamento,
      folhas: updateDto.folhas,
      termo_matricula: updateDto.termo_matricula,
      cartorio_do_casamento: updateDto.cartorio_do_casamento,
      // Converter booleans para 'sim'/'nao' pois o banco espera TEXT
      regime_diferente_de_comunhao_parcial: updateDto.regime_diferente_de_comunhao_parcial !== undefined
        ? (updateDto.regime_diferente_de_comunhao_parcial ? 'sim' : 'nao')
        : undefined,
      escritura_de_pacto_antenupcial: updateDto.escritura_de_pacto_antenupcial !== undefined
        ? (updateDto.escritura_de_pacto_antenupcial ? 'sim' : 'nao')
        : undefined,
      dados_de_registro_do_pacto: updateDto.dados_de_registro_do_pacto,
      uniao_estavel: updateDto.uniao_estavel !== undefined
        ? (updateDto.uniao_estavel ? 'sim' : 'nao')
        : undefined,
      dados_da_escritura_publica_de_uniao_estavel: updateDto.dados_da_escritura_publica_de_uniao_estavel,
      cpf_do_conjuge_companheiro: updateDto.cpf_do_conjuge_companheiro,
      rg_do_conjuge_companheiro: updateDto.rg_do_conjuge_companheiro,
      orgao_emissor_do_conjuge_companheiro: updateDto.orgao_emissor_do_conjuge_companheiro,
      profissao_do_conjuge_companheiro: updateDto.profissao_do_conjuge_companheiro,
      data_de_nascimento_do_conjuge_companheiro: updateDto.data_de_nascimento_do_conjuge_companheiro,
      naturalidade_do_conjuge_companheiro: updateDto.naturalidade_do_conjuge_companheiro,
      email_do_conjuge_companheiro: updateDto.email_do_conjuge_companheiro,
      telefone_do_conjuge_companheiro: updateDto.telefone_do_conjuge_companheiro,
    };

    for (const [campo, valor] of Object.entries(camposMap)) {
      if (valor !== undefined) {
        fields.push(`${campo} = ?`);
        // Usa ?? null para preservar valores falsy como 0, false, '' quando necessário
        values.push(valor ?? null);
      }
    }

    if (fields.length === 0) {
      throw new BadRequestException('Nenhum campo fornecido para atualização');
    }

    // Atualizar timestamp (CURRENT_TIMESTAMP é função SQL, não precisa de placeholder)
    fields.push('updated_at = CURRENT_TIMESTAMP');

    // Executar atualização (id é passado separadamente para o WHERE)
    console.log('[DEBUG] Executando UPDATE no cadastro ID:', id);
    console.log('[DEBUG] Campos a atualizar:', fields);
    console.log('[DEBUG] Valores:', values);
    
    db.prepare(`UPDATE cadastro_contratual SET ${fields.join(', ')} WHERE id = ?`).run(
      ...values,
      id,
    );
    
    console.log('[DEBUG] UPDATE executado com sucesso');

    // Atualizar cadastro simplificado se campos relevantes mudaram
    await this.atualizarCadastroSimplificado(id);

    // Retornar cadastro atualizado
    return this.findOne(id);
  }

  async remove(id: number): Promise<void> {
    // Validar existência
    await this.findOne(id);

    const db = this.databaseService.getDb();

    // Validar se não tem contratos vinculados
    const contratos = db
      .prepare('SELECT id FROM contratos WHERE cliente_id = ?')
      .all(id);

    if (contratos.length > 0) {
      throw new ConflictException(
        'Não é possível excluir cadastro com contratos vinculados',
      );
    }

    // Excluir do banco (cadastro simplificado será deletado por CASCADE)
    db.prepare('DELETE FROM cadastro_contratual WHERE id = ?').run(id);
  }

  /**
   * Cria cadastro simplificado automaticamente a partir do cadastro contratual
   */
  private async criarCadastroSimplificado(cadastroContratualId: number): Promise<void> {
    const db = this.databaseService.getDb();
    const cadastro = await this.findOne(cadastroContratualId);

    // Verificar se já existe
    const existe = db
      .prepare('SELECT id FROM cadastro_simplificado WHERE cadastro_contratual_id = ?')
      .get(cadastroContratualId);

    if (existe) {
      return; // Já existe, não criar novamente
    }

    // Inserir cadastro simplificado
    db.prepare(
      `INSERT INTO cadastro_simplificado (
        cadastro_contratual_id, nome_completo, cpf_cnpj, endereco, bairro, 
        cidade, uf, cep, email1, telefone1
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      cadastroContratualId,
      cadastro.nome_completo,
      cadastro.cpf_cnpj,
      cadastro.endereco_completo ?? null,
      cadastro.bairro ?? null,
      cadastro.cidade ?? null,
      cadastro.uf ?? null,
      cadastro.cep ?? null,
      cadastro.email ?? null,
      cadastro.telefone ?? null,
    );
  }

  /**
   * Atualiza cadastro simplificado quando o cadastro contratual é atualizado
   */
  private async atualizarCadastroSimplificado(cadastroContratualId: number): Promise<void> {
    const db = this.databaseService.getDb();
    console.log('[DEBUG] Atualizando cadastro simplificado para ID:', cadastroContratualId);
    
    const cadastro = await this.findOne(cadastroContratualId);

    // Verificar se existe cadastro simplificado
    const simplificado = db
      .prepare('SELECT id FROM cadastro_simplificado WHERE cadastro_contratual_id = ?')
      .get(cadastroContratualId) as { id: number } | undefined;

    if (simplificado) {
      console.log('[DEBUG] Cadastro simplificado encontrado (ID:', simplificado.id, ') - atualizando');
      // Atualizar campos que são copiados do cadastro contratual
      db.prepare(
        `UPDATE cadastro_simplificado 
         SET nome_completo = ?, cpf_cnpj = ?, endereco = ?, bairro = ?, 
             cidade = ?, uf = ?, cep = ?, email1 = ?, telefone1 = ?, 
             updated_at = CURRENT_TIMESTAMP
         WHERE cadastro_contratual_id = ?`,
      ).run(
        cadastro.nome_completo,
        cadastro.cpf_cnpj,
        cadastro.endereco_completo ?? null,
        cadastro.bairro ?? null,
        cadastro.cidade ?? null,
        cadastro.uf ?? null,
        cadastro.cep ?? null,
        cadastro.email ?? null,
        cadastro.telefone ?? null,
        cadastroContratualId,
      );
      console.log('[DEBUG] Cadastro simplificado atualizado com sucesso');
    } else {
      console.log('[DEBUG] Cadastro simplificado NÃO encontrado - criando novo');
      // Criar se não existir
      await this.criarCadastroSimplificado(cadastroContratualId);
      console.log('[DEBUG] Novo cadastro simplificado criado');
    }
  }
}

