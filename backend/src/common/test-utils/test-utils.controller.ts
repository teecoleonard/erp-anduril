import { Controller, Post, Body, Param, ParseIntPipe, HttpCode, HttpStatus } from '@nestjs/common';
import { ContratosService } from '../../contratos/contratos.service';
import { DatabaseService } from '../../database/database.service';

@Controller('test-utils')
export class TestUtilsController {
  constructor(
    private readonly contratosService: ContratosService,
    private readonly databaseService: DatabaseService,
  ) {}

  @Post('sync-status')
  @HttpCode(HttpStatus.OK)
  async syncStatus() {
    console.log(`\n🛠️ [TEST-UTILS] Sincronizando todos os status de contratos...`);
    // O findAll por padrão já dispara:
    // 1. atualizarStatusPorDataVencimento()
    // 2. atualizarStatusInadimplente()
    await this.contratosService.findAll();
    return { success: true, message: 'Status sincronizados com sucesso' };
  }

  @Post('boletos/:id/vencimento')
  @HttpCode(HttpStatus.OK)
  async updateBoletoVencimento(
    @Param('id', ParseIntPipe) id: number,
    @Body('data_vencimento') dataVencimento: string,
  ) {
    console.log(`\n🛠️ [TEST-UTILS] Forçando data de vencimento do boleto ${id} para ${dataVencimento}`);
    const db = this.databaseService.getDb();
    db.prepare('UPDATE boletos SET data_vencimento = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
      .run(dataVencimento, id);
    
    return { success: true, boletoId: id, novaDataVencimento: dataVencimento };
  }

  @Post('contratos/:id/vencimento')
  @HttpCode(HttpStatus.OK)
  async updateContratoVencimento(
    @Param('id', ParseIntPipe) id: number,
    @Body('data_vencimento') dataVencimento: string,
  ) {
    console.log(`\n🛠️ [TEST-UTILS] Forçando data de vencimento do contrato ${id} para ${dataVencimento}`);
    const db = this.databaseService.getDb();
    db.prepare('UPDATE contratos SET data_vencimento = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
      .run(dataVencimento, id);
    
    return { success: true, contratoId: id, novaDataVencimento: dataVencimento };
  }
}
