import {
  BadRequestException, Body, ConflictException, Controller, Get, Injectable, Module, NotFoundException, Param, ParseIntPipe, Post, Query, Res,
  UploadedFile, UploadedFiles, UseGuards, UseInterceptors,
} from '@nestjs/common';
import { FileFieldsInterceptor, FileInterceptor } from '@nestjs/platform-express';
import { Type } from 'class-transformer';
import { IsDateString, IsInt, IsNotEmpty, IsString, Matches, MaxLength } from 'class-validator';
import type { Response } from 'express';
import { DataSource, MoreThanOrEqual } from 'typeorm';
import { ActividadesModule } from '../actividades/actividades.module';
import { ActividadesService } from '../actividades/actividades.service';
import { HistorialAlquileresController, HistorialAlquileresService } from './historial';
import { HistorialesModule } from '../historiales/historiales.module';
import { enviarArchivo, subida } from '../common/archivos';
import { DIA_CODIGO, diaSemana, hhmm, hoyISO, seSuperponen, sumarDias } from '../common/fechas';
import { JwtAuthGuard } from '../common/jwt.guards';
import { Roles } from '../common/roles.decorator';
import { RolesGuard } from '../common/roles.guard';
import { Actividad, Alquiler, Espacio } from '../entidades';

const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

class AlquilerDto {
  @Type(() => Number) @IsInt({ message: 'Elegí el espacio' }) espacioId: number;
  @IsDateString({}, { message: 'Elegí la fecha' }) fecha: string;
  @Matches(HORA, { message: 'Hora de inicio inválida' }) horaDesde: string;
  @Matches(HORA, { message: 'Hora de fin inválida' }) horaHasta: string;
  @IsString() @IsNotEmpty({ message: 'Falta el nombre o la institución' }) @MaxLength(120) nombre: string;
  @Matches(/^\d{7,11}$/, { message: 'El DNI o CUIT tiene que ser solo números' }) dni: string;
  @IsString() @IsNotEmpty({ message: 'Falta el contacto' }) @MaxLength(60) contacto: string;
}

const ESTADO_TEXTO = { confirmada: 'Confirmada', falta_comprobante: 'Falta comprobante', cancelada: 'Cancelada', finalizada: 'Finalizada' };

@Injectable()
export class AlquileresService {
  constructor(private readonly ds: DataSource, private readonly actividades: ActividadesService) {}

  private vista(x: Alquiler) {
    const hoy = hoyISO();
    const estado = x.estado !== 'cancelada' && x.fecha < hoy ? 'finalizada' : x.estado;
    // cuándo es respecto de hoy: para las etiquetas "Hoy", "Próximo" y "Ya pasó"
    const cuando = x.fecha === hoy ? 'hoy' : x.fecha > hoy ? 'proximo' : 'paso';
    return {
      cuando,
      id: x.id, espacioId: x.espacioId, espacio: x.espacio?.nombre ?? '', fecha: x.fecha, horaDesde: hhmm(x.horaDesde), horaHasta: hhmm(x.horaHasta),
      nombre: x.nombre, dni: x.dni, contacto: x.contacto, tieneNota: !!x.notaArchivo, tieneComprobante: !!x.comprobanteArchivo,
      estado, estadoTexto: ESTADO_TEXTO[estado],
    };
  }

  /**
   * Reservas del año en curso y futuras (los años terminados se pasan a PDF y salen de la tabla),
   * de la más nueva a la más vieja por fecha y hora.
   */
  async listar() {
    const lista = await this.ds.getRepository(Alquiler).find({
      where: { fecha: MoreThanOrEqual(`${hoyISO().slice(0, 4)}-01-01`) },
      relations: { espacio: true },
      order: { fecha: 'DESC', horaDesde: 'DESC', id: 'DESC' },
      take: 5000,
    });
    return lista.map((x) => this.vista(x));
  }

  async crear(dto: AlquilerDto, nota?: string, comprobante?: string) {
    if (dto.horaHasta <= dto.horaDesde) throw new BadRequestException('El horario no es válido');
    if (dto.fecha.slice(0, 10) < hoyISO()) throw new BadRequestException('La fecha ya pasó');
    const fecha = dto.fecha.slice(0, 10);
    return this.ds.transaction(async (m) => {
    // se bloquea el espacio: dos reservas simultáneas del mismo lugar se atienden de a una
    const espacio = await m.getRepository(Espacio).findOne({ where: { id: dto.espacioId }, lock: { mode: 'pessimistic_write' } });
    if (!espacio) throw new BadRequestException('El espacio elegido no existe');
    const otras = await m.getRepository(Alquiler).find({ where: { espacioId: dto.espacioId, fecha } });
    const c1 = otras.find((x) => x.estado !== 'cancelada' && seSuperponen(dto.horaDesde, dto.horaHasta, x.horaDesde, x.horaHasta));
    if (c1) throw new ConflictException(`Ese horario está ocupado por otra reserva (${c1.nombre}, ${hhmm(c1.horaDesde)} a ${hhmm(c1.horaHasta)})`);
    const dia = DIA_CODIGO[diaSemana(fecha)];
    const acts = await m.getRepository(Actividad).find({ where: { espacioId: dto.espacioId, activa: true } });
    const c2 = acts.find((a) => a.dias.includes(dia) && seSuperponen(dto.horaDesde, dto.horaHasta, a.horaDesde, a.horaHasta));
    if (c2) throw new ConflictException(`Ese horario está ocupado por ${c2.nombre} (${hhmm(c2.horaDesde)} a ${hhmm(c2.horaHasta)})`);
    const x = await m.getRepository(Alquiler).save({
      ...dto, fecha, notaArchivo: nota ?? null, comprobanteArchivo: comprobante ?? null, estado: comprobante ? 'confirmada' : 'falta_comprobante',
    });
    return { id: x.id };
    });
  }

  async uno(id: number) {
    const x = await this.ds.getRepository(Alquiler).findOneBy({ id });
    if (!x) throw new NotFoundException('No existe la reserva');
    return x;
  }

  async comprobante(id: number, archivo: string) {
    const x = await this.uno(id);
    if (x.estado === 'cancelada') throw new BadRequestException('La reserva está cancelada');
    await this.ds.getRepository(Alquiler).update(id, { comprobanteArchivo: archivo, estado: 'confirmada' });
    return { ok: true };
  }

  async cancelar(id: number) {
    const x = await this.uno(id);
    if (x.estado === 'cancelada') throw new BadRequestException('La reserva ya estaba cancelada');
    await this.ds.getRepository(Alquiler).update(id, { estado: 'cancelada' });
    return { ok: true };
  }

  /** Semana de lunes a sábado con clases y alquileres. */
  async calendario(desde?: string) {
    let lunes = desde && /^\d{4}-\d{2}-\d{2}$/.test(desde) ? desde : hoyISO();
    while (diaSemana(lunes) !== 1) lunes = sumarDias(lunes, diaSemana(lunes) === 0 ? 1 : -1);
    const sabado = sumarDias(lunes, 5);
    const [acts, alqs] = await Promise.all([
      this.actividades.listar(),
      this.ds.getRepository(Alquiler).createQueryBuilder('x').leftJoinAndSelect('x.espacio', 'e')
        .where('x.fecha BETWEEN :a AND :b AND x.estado <> :c', { a: lunes, b: sabado, c: 'cancelada' }).getMany(),
    ]);
    const dias = Array.from({ length: 6 }, (_, i) => {
      const fecha = sumarDias(lunes, i);
      const codigo = DIA_CODIGO[diaSemana(fecha)];
      const eventos = [
        ...acts.filter((a) => a.dias.includes(codigo)).map((a) => ({
          tipo: 'actividad' as const, id: a.id, titulo: a.nombre, sub: a.profesor ?? '', desde: a.horaDesde, hasta: a.horaHasta,
          espacioId: a.espacioId, espacio: a.espacio, inscriptos: a.inscriptos, cupo: a.cupo,
        })),
        ...alqs.filter((x) => x.fecha === fecha).map((x) => ({
          tipo: 'alquiler' as const, id: x.id, titulo: 'Alquiler', sub: x.nombre, desde: hhmm(x.horaDesde), hasta: hhmm(x.horaHasta),
          espacioId: x.espacioId, espacio: x.espacio?.nombre ?? '', inscriptos: 0, cupo: 0,
        })),
      ].sort((a, b) => a.desde.localeCompare(b.desde));
      return { fecha, codigo, eventos };
    });
    return { lunes, sabado, dias };
  }
}

@Controller('alquileres')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin')
class AlquileresController {
  constructor(private readonly svc: AlquileresService) {}

  @Get() listar() { return this.svc.listar(); }

  @Post()
  @UseInterceptors(FileFieldsInterceptor([{ name: 'nota', maxCount: 1 }, { name: 'comprobante', maxCount: 1 }], subida('alquileres')))
  crear(@Body() dto: AlquilerDto, @UploadedFiles() f: { nota?: Express.Multer.File[]; comprobante?: Express.Multer.File[] } = {}) {
    return this.svc.crear(dto, f.nota?.[0]?.filename, f.comprobante?.[0]?.filename);
  }

  @Post(':id/comprobante')
  @UseInterceptors(FileInterceptor('archivo', subida('alquileres')))
  comprobante(@Param('id', ParseIntPipe) id: number, @UploadedFile() archivo?: Express.Multer.File) {
    if (!archivo) throw new BadRequestException('Elegí un archivo');
    return this.svc.comprobante(id, archivo.filename);
  }

  @Post(':id/cancelar') cancelar(@Param('id', ParseIntPipe) id: number) { return this.svc.cancelar(id); }

  @Get(':id/archivo/:cual')
  async archivo(@Param('id', ParseIntPipe) id: number, @Param('cual') cual: string, @Res() res: Response) {
    const x = await this.svc.uno(id);
    enviarArchivo(res, 'alquileres', cual === 'nota' ? x.notaArchivo : x.comprobanteArchivo);
  }
}

@Controller('calendario')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin')
class CalendarioController {
  constructor(private readonly svc: AlquileresService) {}
  @Get() semana(@Query('desde') desde?: string) { return this.svc.calendario(desde); }
}

@Module({
  imports: [ActividadesModule, HistorialesModule],
  providers: [AlquileresService, HistorialAlquileresService],
  // el historial va primero para que la ruta /alquileres/historial no la tome /alquileres/:id
  controllers: [HistorialAlquileresController, AlquileresController, CalendarioController],
})
export class AlquileresModule {}
