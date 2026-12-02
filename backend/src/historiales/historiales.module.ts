import { Controller, Get, Module, Param, ParseIntPipe, Post, Res, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import { enviarArchivo } from '../common/archivos';
import { JwtAuthGuard } from '../common/jwt.guards';
import { Roles } from '../common/roles.decorator';
import { RolesGuard } from '../common/roles.guard';
import { CierresService } from './cierres.service';
import { HistorialesService } from './historiales.service';
import { LimpiezaService } from './limpieza.service';

@Controller('historiales')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin')
class HistorialesController {
  constructor(private readonly svc: HistorialesService, private readonly cierres: CierresService) {}

  /** Todos los períodos cerrados, del más nuevo al más viejo. */
  @Get()
  listar() {
    return this.svc.listar();
  }

  /** Cerrar a mano una temporada que ya terminó (normalmente se cierra sola al día siguiente). */
  @Post('temporada/:tipo')
  async cerrarTemporada(@Param('tipo') tipo: string) {
    const r = await this.cierres.cerrarTemporada(tipo === 'colonia' ? 'colonia' : 'pileta', true);
    return r ?? { ok: true, mensaje: 'La temporada ya estaba cerrada' };
  }

  @Get(':id/:formato')
  async descargar(@Param('id', ParseIntPipe) id: number, @Param('formato') formato: string, @Res() res: Response) {
    const f = formato === 'csv' ? 'csv' : 'pdf';
    const a = await this.svc.archivo(id, f);
    res.setHeader('Content-Type', f === 'pdf' ? 'application/pdf' : 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${a.descarga}"`);
    enviarArchivo(res, a.carpeta, a.nombre);
  }
}

@Module({
  providers: [HistorialesService, CierresService, LimpiezaService],
  controllers: [HistorialesController],
  exports: [HistorialesService, CierresService],
})
export class HistorialesModule {}
