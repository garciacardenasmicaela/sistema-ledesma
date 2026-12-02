import { Controller, Get, Module, UseGuards } from '@nestjs/common';
import { existsSync } from 'fs';
import { readdir, stat, statfs } from 'fs/promises';
import { join } from 'path';
import { DataSource } from 'typeorm';
import { RAIZ_ARCHIVOS } from '../common/archivos';
import { erroresRecientes } from '../common/errores-recientes';
import { JwtAuthGuard } from '../common/jwt.guards';
import { leerTareas } from '../common/registro-tareas';
import { Roles } from '../common/roles.decorator';
import { RolesGuard } from '../common/roles.guard';
import { RespaldosModule, RespaldosService } from '../respaldos/respaldos';

const NOMBRES: Record<string, string> = {
  nuevo_mes: 'Cambio de mes (talonario)',
  respaldo: 'Respaldo diario',
  limpieza: 'Limpieza de archivos',
  cierre_anual: 'Cierre del año',
  temporada_pileta: 'Cierre de temporada de pileta',
  temporada_colonia: 'Cierre de temporada de colonia',
  alquileres: 'Archivo anual de alquileres',
};

async function tamanio(dir: string): Promise<number> {
  if (!existsSync(dir)) return 0;
  let total = 0;
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const r = join(dir, e.name);
    if (e.isDirectory()) total += await tamanio(r);
    else if (e.isFile()) total += (await stat(r)).size;
  }
  return total;
}

export interface Aviso { nivel: 'error' | 'aviso'; texto: string }

@Controller('sistema')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin')
class SistemaController {
  constructor(private readonly ds: DataSource, private readonly respaldos: RespaldosService) {}

  /** Todo lo que hay que mirar para saber si el sistema anda bien, con avisos en criollo. */
  @Get('estado')
  async estado() {
    const avisos: Aviso[] = [];
    const [respaldos, tareas, archivos] = await Promise.all([
      this.respaldos.listar().catch(() => []),
      leerTareas(this.ds).catch(() => []),
      tamanio(RAIZ_ARCHIVOS).catch(() => 0),
    ]);
    const ultimo = respaldos[0] ?? null;
    const horasRespaldo = ultimo ? (Date.now() - new Date(ultimo.fecha.replace(' ', 'T') + ':00-03:00').getTime()) / 3_600_000 : null;
    if (horasRespaldo == null) avisos.push({ nivel: 'error', texto: 'Todavía no hay ningún respaldo. Hacé uno desde "Respaldos".' });
    else if (horasRespaldo > 30) avisos.push({ nivel: 'error', texto: `El último respaldo es de hace ${Math.round(horasRespaldo / 24)} día(s). Revisá que la compu quede prendida de noche.` });

    let disco: { libre: number; total: number } | null = null;
    try {
      const s = await statfs(RAIZ_ARCHIVOS);
      disco = { libre: s.bavail * s.bsize, total: s.blocks * s.bsize };
      if (disco.libre / disco.total < 0.1) avisos.push({ nivel: 'error', texto: `Queda poco espacio en el disco (${Math.round(disco.libre / 1073741824)} GB libres). Liberá espacio en la compu.` });
    } catch { /* algunos sistemas no informan el disco */ }

    let base = 0;
    try {
      const [r] = await this.ds.query('SELECT COALESCE(SUM(data_length + index_length), 0) AS b FROM information_schema.tables WHERE table_schema = DATABASE()');
      base = Number(r.b);
    } catch { /* sin permisos para leer el tamaño */ }

    for (const t of tareas) {
      if (!t.ok) avisos.push({ nivel: 'error', texto: `Falló "${NOMBRES[t.tarea] ?? t.tarea}": ${t.detalle}` });
    }
    const errores = erroresRecientes();
    const ultimas24 = errores.filter((e) => Date.now() - new Date(e.cuando).getTime() < 86_400_000);
    if (ultimas24.length >= 5) avisos.push({ nivel: 'aviso', texto: `Hubo ${ultimas24.length} errores del servidor en las últimas 24 horas.` });

    return {
      ok: !avisos.some((a) => a.nivel === 'error'),
      avisos,
      respaldo: ultimo ? { fecha: ultimo.fecha, bytes: ultimo.bytes, horas: Math.round(horasRespaldo!), cantidad: respaldos.length, carpeta: this.respaldos.carpeta } : null,
      disco,
      espacio: { archivos, base },
      tareas: tareas.map((t) => ({ ...t, nombre: NOMBRES[t.tarea] ?? t.tarea })).sort((a, b) => a.nombre.localeCompare(b.nombre)),
      errores: errores.slice(0, 15),
      encendidoHace: Math.round(process.uptime()),
      version: process.env.npm_package_version ?? '1.0',
    };
  }
}

@Module({ imports: [RespaldosModule], controllers: [SistemaController] })
export class SistemaModule {}
