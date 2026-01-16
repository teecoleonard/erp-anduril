import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { validarCPF, validarCNPJ } from '../common/validators/cpf-cnpj.validator';
import { LoggerService } from '../common/logger/logger.service';

export interface DadosEmpresa {
  id?: number;
  tipo_inscricao: '1' | '2'; // '1' = CPF, '2' = CNPJ
  numero_inscricao: string; // CPF/CNPJ sem formatação
  codigo_transmissao?: string;
  nome_empresa: string; // Máx 30 caracteres para CNAB
  agencia?: string;
  digito_agencia?: string;
  conta_corrente?: string;
  digito_conta?: string;
  carteira?: string;
  codigo_cooperativa?: string; // Código da cooperativa (4 dígitos) para Sicoob
  codigo_cliente?: string; // Código do cliente/beneficiário (10 dígitos) para Sicoob
  modalidade?: string; // Modalidade (2 dígitos) para Sicoob
  created_at?: string;
  updated_at?: string;
}

export interface UpdateDadosEmpresaDto {
  tipo_inscricao?: '1' | '2';
  numero_inscricao?: string;
  codigo_transmissao?: string;
  nome_empresa?: string;
  agencia?: string;
  digito_agencia?: string;
  conta_corrente?: string;
  digito_conta?: string;
  carteira?: string;
  codigo_cooperativa?: string; // Código da cooperativa (4 dígitos) para Sicoob
  codigo_cliente?: string; // Código do cliente/beneficiário (10 dígitos) para Sicoob
  modalidade?: string; // Modalidade (2 dígitos) para Sicoob
}

@Injectable()
export class EmpresaService {
  constructor(
    private readonly databaseService: DatabaseService,
    private readonly logger: LoggerService,
  ) {}

  /**
   * Busca os dados da empresa (sempre retorna o primeiro registro)
   */
  async findOne(): Promise<DadosEmpresa> {
    const db = this.databaseService.getDb();
    const empresa = db.prepare('SELECT * FROM dados_empresa ORDER BY id LIMIT 1').get() as DadosEmpresa | undefined;

    if (!empresa) {
      throw new NotFoundException('Dados da empresa não encontrados');
    }

    return empresa;
  }

  /**
   * Atualiza os dados da empresa (sempre atualiza o primeiro registro)
   */
  async update(updateDto: UpdateDadosEmpresaDto): Promise<DadosEmpresa> {
    const db = this.databaseService.getDb();

    // Verificar se existe registro
    const empresaExistente = await this.findOne().catch(() => null);
    
    if (!empresaExistente) {
      // Criar novo registro se não existir
      return this.create(updateDto as DadosEmpresa);
    }

    // Validar CPF/CNPJ se fornecido
    if (updateDto.numero_inscricao) {
      const tipoInscricao = updateDto.tipo_inscricao || empresaExistente.tipo_inscricao;
      
      if (tipoInscricao === '1') {
        if (!validarCPF(updateDto.numero_inscricao)) {
          throw new BadRequestException('CPF inválido');
        }
      } else if (tipoInscricao === '2') {
        if (!validarCNPJ(updateDto.numero_inscricao)) {
          throw new BadRequestException('CNPJ inválido');
        }
      }
    }

    // Validar nome da empresa (máx 30 caracteres para CNAB)
    if (updateDto.nome_empresa && updateDto.nome_empresa.length > 30) {
      throw new BadRequestException('Nome da empresa deve ter no máximo 30 caracteres');
    }

    // Limpar formatação do CPF/CNPJ
    const numeroInscricaoLimpo = updateDto.numero_inscricao
      ? updateDto.numero_inscricao.replace(/\D/g, '')
      : empresaExistente.numero_inscricao;

    // Construir query de atualização dinamicamente
    const campos: string[] = [];
    const valores: any[] = [];

    if (updateDto.tipo_inscricao !== undefined) {
      campos.push('tipo_inscricao = ?');
      valores.push(updateDto.tipo_inscricao);
    }
    if (updateDto.numero_inscricao !== undefined) {
      campos.push('numero_inscricao = ?');
      valores.push(numeroInscricaoLimpo);
    }
    if (updateDto.codigo_transmissao !== undefined) {
      campos.push('codigo_transmissao = ?');
      valores.push(updateDto.codigo_transmissao);
    }
    if (updateDto.nome_empresa !== undefined) {
      campos.push('nome_empresa = ?');
      valores.push(updateDto.nome_empresa.substring(0, 30)); // Limitar a 30 caracteres
    }
    if (updateDto.agencia !== undefined) {
      campos.push('agencia = ?');
      valores.push(updateDto.agencia);
    }
    if (updateDto.digito_agencia !== undefined) {
      campos.push('digito_agencia = ?');
      valores.push(updateDto.digito_agencia);
    }
    if (updateDto.conta_corrente !== undefined) {
      campos.push('conta_corrente = ?');
      valores.push(updateDto.conta_corrente);
    }
    if (updateDto.digito_conta !== undefined) {
      campos.push('digito_conta = ?');
      valores.push(updateDto.digito_conta);
    }
    if (updateDto.carteira !== undefined) {
      campos.push('carteira = ?');
      valores.push(updateDto.carteira);
    }
    // Campos do Sicoob: atualizar sempre que fornecido
    // Se vazio, salva como NULL para usar fallback do .env
    if (updateDto.codigo_cooperativa !== undefined) {
      campos.push('codigo_cooperativa = ?');
      valores.push(updateDto.codigo_cooperativa.trim() !== '' ? updateDto.codigo_cooperativa : null);
    }
    if (updateDto.codigo_cliente !== undefined) {
      campos.push('codigo_cliente = ?');
      valores.push(updateDto.codigo_cliente.trim() !== '' ? updateDto.codigo_cliente : null);
    }
    if (updateDto.modalidade !== undefined) {
      campos.push('modalidade = ?');
      valores.push(updateDto.modalidade.trim() !== '' ? updateDto.modalidade : null);
    }

    if (campos.length === 0) {
      return empresaExistente;
    }

    campos.push('updated_at = CURRENT_TIMESTAMP');
    valores.push(empresaExistente.id);

    const query = `UPDATE dados_empresa SET ${campos.join(', ')} WHERE id = ?`;
    
    try {
      db.prepare(query).run(...valores);
      this.logger.log('Dados da empresa atualizados com sucesso', 'EmpresaService');
      
      return this.findOne();
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      this.logger.error(`Erro ao atualizar dados da empresa: ${errorMessage}`, undefined, 'EmpresaService');
      throw new BadRequestException(`Erro ao atualizar dados da empresa: ${errorMessage}`);
    }
  }

  /**
   * Cria um novo registro de dados da empresa (apenas se não existir)
   */
  private async create(createDto: DadosEmpresa): Promise<DadosEmpresa> {
    const db = this.databaseService.getDb();

    // Validar CPF/CNPJ
    if (createDto.tipo_inscricao === '1') {
      if (!validarCPF(createDto.numero_inscricao)) {
        throw new BadRequestException('CPF inválido');
      }
    } else if (createDto.tipo_inscricao === '2') {
      if (!validarCNPJ(createDto.numero_inscricao)) {
        throw new BadRequestException('CNPJ inválido');
      }
    }

    // Validar nome da empresa
    if (createDto.nome_empresa && createDto.nome_empresa.length > 30) {
      throw new BadRequestException('Nome da empresa deve ter no máximo 30 caracteres');
    }

    // Limpar formatação do CPF/CNPJ
    const numeroInscricaoLimpo = createDto.numero_inscricao.replace(/\D/g, '');

    try {
      const result = db
        .prepare(
          `INSERT INTO dados_empresa (
            tipo_inscricao, numero_inscricao, codigo_transmissao, nome_empresa,
            agencia, digito_agencia, conta_corrente, digito_conta, carteira,
            codigo_cooperativa, codigo_cliente, modalidade
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(
          createDto.tipo_inscricao,
          numeroInscricaoLimpo,
          createDto.codigo_transmissao || '',
          createDto.nome_empresa.substring(0, 30),
          createDto.agencia || '',
          createDto.digito_agencia || '',
          createDto.conta_corrente || '',
          createDto.digito_conta || '',
          createDto.carteira || '01',
          createDto.codigo_cooperativa || '0001',
          createDto.codigo_cliente || '0000000001',
          createDto.modalidade || '01',
        );

      this.logger.log('Dados da empresa criados com sucesso', 'EmpresaService');
      
      return this.findOne();
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      this.logger.error(`Erro ao criar dados da empresa: ${errorMessage}`, undefined, 'EmpresaService');
      throw new BadRequestException(`Erro ao criar dados da empresa: ${errorMessage}`);
    }
  }
}
