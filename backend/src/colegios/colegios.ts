import {
  BadRequestException, Body, Controller, Get, Injectable, Module, NotFoundException, Param, ParseIntPipe, Post, Res, UploadedFile, UseGuards, UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { randomBytes } from 'crypto';
import type { Response } from 'express';
import { DataSource } from 'typeorm';
import { CatalogoService } from '../catalogo/catalogo.service';
import { enviarArchivo, subida } from '../common/archivos';
import { hoyISO } from '../common/fechas';
import { JwtAuthGuard } from '../common/jwt.guards';
import { Roles } from '../common/roles.decorator';
import { RolesGuard } from '../common/roles.guard';
import { Colegio, ColegioAlumno } from '../entidades';

class ColegioDto {
  @IsString() @IsNotEmpty({ message: 'Escribí el nombre del colegio' }) @MaxLength(120) nombre: string;
  @IsOptional() @IsString() @MaxLength(120) contacto?: string;
}

interface AlumnoCarga { dni: string; apellido: string; nombre: string; fechaNacimiento?: string | null }

@Injectable()
export class ColegiosService {
  constructor(private readonly ds: DataSource, private readonly catalogo: CatalogoService) {}

  private async precio() {
    return (await this.catalogo.precios()).esc ?? 0;
  }

  async listar() {
    // se cuentan los alumnos en la base, sin traer las listas completas
    const [lista, precio] = await Promise.all([
      this.ds.getRepository(Colegio).createQueryBuilder('c').loadRelationCountAndMap('c.cantidad', 'c.alumnos').orderBy('c.id', 'ASC')
        .getMany() as Promise<(Colegio & { cantidad: number })[]>,
      this.precio(),
    ]);
    return lista.map((c) => ({
      id: c.id, nombre: c.nombre, contacto: c.contacto, codigo: c.codigo, linkToken: c.linkToken, estado: c.estado,
      alumnos: c.cantidad, total: c.cantidad * precio, precio, tieneComprobante: !!c.comprobante,
      enviadoEn: c.enviadoEn, aprobadoEn: c.aprobadoEn,
    }));
  }

  async crear(dto: ColegioDto) {
    const repo = this.ds.getRepository(Colegio);
    const n = (await repo.count()) + 1;
    let codigo = `COL-${String(n).padStart(4, '0')}`;
    while (await repo.existsBy({ codigo })) codigo = `COL-${String(Math.floor(Math.random() * 9999)).padStart(4, '0')}`;
    const c = await repo.save(repo.create({ nombre: dto.nombre.trim(), contacto: dto.contacto?.trim() || null, codigo, linkToken: randomBytes(18).toString('base64url') }));
    return { id: c.id, codigo: c.codigo, linkToken: c.linkToken };
  }

  async uno(id: number) {
    const c = await this.ds.getRepository(Colegio).findOne({ where: { id }, relations: { alumnos: true } });
    if (!c) throw new NotFoundException('No existe el colegio');
    return c;
  }

  async detalle(id: number) {
    const c = await this.uno(id);
    const precio = await this.precio();
    return {
      id: c.id, nombre: c.nombre, codigo: c.codigo, estado: c.estado, enviadoEn: c.enviadoEn, aprobadoEn: c.aprobadoEn, precio,
      total: c.alumnos.length * precio,
      alumnos: c.alumnos.sort((a, b) => a.apellido.localeCompare(b.apellido)).map((a) => ({ dni: a.dni, apellido: a.apellido, nombre: a.nombre, fechaNacimiento: a.fechaNacimiento })),
    };
  }

  async cambiarEstado(id: number, estado: 'aprobado' | 'rechazado') {
    const r = await this.ds.getRepository(Colegio).update({ id, estado: 'por_aprobar' }, { estado, aprobadoEn: estado === 'aprobado' ? hoyISO() : null });
    if (!r.affected) {
      await this.uno(id); // 404 si no existe
      throw new BadRequestException('El colegio no tiene una carga para revisar');
    }
    return { ok: true, alumnos: await this.ds.getRepository(ColegioAlumno).countBy({ colegioId: id }) };
  }

  // ---------------------------------------------------------------- link público
  private async porToken(token: string) {
    const c = await this.ds.getRepository(Colegio).findOne({ where: { linkToken: token }, relations: { alumnos: true } });
    if (!c) throw new NotFoundException('El link no es válido. Pedí uno nuevo en la administración del complejo.');
    return c;
  }

  async publico(token: string) {
    const c = await this.porToken(token);
    const precio = await this.precio();
    return {
      nombre: c.nombre, codigo: c.codigo, estado: c.estado, precio, total: c.alumnos.length * precio,
      alumnos: c.alumnos.map((a) => ({ dni: a.dni, apellido: a.apellido, nombre: a.nombre, fechaNacimiento: a.fechaNacimiento })),
    };
  }

  async cargar(token: string, alumnosJson: string, archivo: string) {
    const c = await this.porToken(token);
    if (c.estado === 'por_aprobar' || c.estado === 'aprobado') throw new BadRequestException('La carga ya fue enviada');
    if (typeof alumnosJson !== 'string' || alumnosJson.length > 200_000) throw new BadRequestException('La lista de alumnos no es válida');
    let alumnos: AlumnoCarga[];
    try {
      alumnos = JSON.parse(alumnosJson);
    } catch {
      throw new BadRequestException('La lista de alumnos no es válida');
    }
    if (!Array.isArray(alumnos) || !alumnos.length) throw new BadRequestException('Cargá al menos un alumno');
    if (alumnos.length > 500) throw new BadRequestException('Son demasiados alumnos para una sola carga');
    const vistos = new Set<string>();
    const limpios = alumnos.map((a, i) => {
      const dni = String(a.dni ?? '').replace(/\D/g, '');
      if (!/^\d{7,8}$/.test(dni) || !String(a.apellido ?? '').trim() || !String(a.nombre ?? '').trim()) {
        throw new BadRequestException(`La fila ${i + 1} está incompleta (DNI, apellido y nombre)`);
      }
      if (vistos.has(dni)) throw new BadRequestException(`El DNI ${dni} está repetido en la lista (fila ${i + 1})`);
      vistos.add(dni);
      const f = typeof a.fechaNacimiento === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(a.fechaNacimiento) && a.fechaNacimiento <= hoyISO() ? a.fechaNacimiento : null;
      return { colegioId: c.id, dni, apellido: String(a.apellido).trim().slice(0, 80), nombre: String(a.nombre).trim().slice(0, 80), fechaNacimiento: f };
    });
    await this.ds.transaction(async (m) => {
      // condicional: si llegan dos envíos a la vez, solo uno queda
      const r = await m.getRepository(Colegio).createQueryBuilder().update()
        .set({ estado: 'por_aprobar', comprobante: archivo, enviadoEn: hoyISO() })
        .where("id = :id AND estado IN ('esperando', 'rechazado')", { id: c.id }).execute();
      if (!r.affected) throw new BadRequestException('La carga ya fue enviada');
      await m.getRepository(ColegioAlumno).delete({ colegioId: c.id });
      await m.getRepository(ColegioAlumno).insert(limpios);
    });
    return { ok: true, alumnos: limpios.length };
  }
}

@Controller('colegios')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin')
class ColegiosController {
  constructor(private readonly svc: ColegiosService) {}

  @Get() listar() { return this.svc.listar(); }
  @Post() crear(@Body() dto: ColegioDto) { return this.svc.crear(dto); }
  @Get(':id') detalle(@Param('id', ParseIntPipe) id: number) { return this.svc.detalle(id); }
  @Post(':id/aprobar') aprobar(@Param('id', ParseIntPipe) id: number) { return this.svc.cambiarEstado(id, 'aprobado'); }
  @Post(':id/rechazar') rechazar(@Param('id', ParseIntPipe) id: number) { return this.svc.cambiarEstado(id, 'rechazado'); }

  @Get(':id/comprobante')
  async comprobante(@Param('id', ParseIntPipe) id: number, @Res() res: Response) {
    enviarArchivo(res, 'colegios', (await this.svc.uno(id)).comprobante);
  }
}

/** Sin sesión: el colegio entra con el link que le manda el complejo. */
@Controller('publico/colegios')
class ColegiosPublicoController {
  constructor(private readonly svc: ColegiosService) {}

  @Get(':token') ver(@Param('token') token: string) { return this.svc.publico(token); }

  @Post(':token')
  @UseInterceptors(FileInterceptor('archivo', subida('colegios')))
  cargar(@Param('token') token: string, @Body('alumnos') alumnos: string, @UploadedFile() archivo?: Express.Multer.File) {
    if (!archivo) throw new BadRequestException('Adjuntá el comprobante de pago');
    return this.svc.cargar(token, alumnos, archivo.filename);
  }
}

@Module({ providers: [ColegiosService], controllers: [ColegiosController, ColegiosPublicoController] })
export class ColegiosModule {}
