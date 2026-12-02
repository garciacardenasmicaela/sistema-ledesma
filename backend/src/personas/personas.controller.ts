import {
  BadRequestException, Body, Controller, ForbiddenException, Get, Param, ParseIntPipe, Patch, Post, Query, Res, UploadedFile, UseGuards, UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { enviarArchivo, subida } from '../common/archivos';
import { JwtAuthGuard, JwtOpcionalGuard } from '../common/jwt.guards';
import { Roles } from '../common/roles.decorator';
import { RolesGuard } from '../common/roles.guard';
import type { UsuarioToken } from '../common/tipos';
import { Usuario } from '../common/usuario.decorator';
import { ActualizarPersonaDto, AgregarInscripcionDto, CambiarDescuentoDto, CrearPersonaDto, FiltroPagosDto, FiltroPersonasDto, PagoMesDto, RechazoDto, RegistrarPagoDto, SubirComprobanteDto } from './dto';
import { PagosService } from './pagos.service';
import { PersonasService } from './personas.service';

@Controller('personas')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin')
export class PersonasController {
  constructor(private readonly svc: PersonasService) {}

  @Get()
  listar(@Query() f: FiltroPersonasDto) {
    return this.svc.listar(f);
  }

  /** Listado completo en CSV, generado y enviado por partes. */
  @Get('exportar.csv')
  async exportar(@Query() f: FiltroPersonasDto, @Res() res: Response) {
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="usuarios_complejo_ledesma_${new Date().toISOString().slice(0, 10)}.csv"`);
    const escribir = (t: string) => new Promise<void>((ok) => (res.write(t) ? ok() : res.once('drain', () => ok())));
    try {
      await this.svc.exportarCsv(f, escribir);
    } finally {
      res.end();
    }
  }

  @Get('dni/:dni')
  porDni(@Param('dni') dni: string) {
    return this.svc.porDni(dni);
  }

  @Post()
  crear(@Body() dto: CrearPersonaDto, @Usuario() u: UsuarioToken) {
    return this.svc.crear(dto, u.nombre);
  }

  /** Agregar un servicio a alguien que ya está en el sistema (no se la carga de nuevo). */
  @Post(':id/inscripciones')
  agregar(@Param('id', ParseIntPipe) id: number, @Body() dto: AgregarInscripcionDto, @Usuario() u: UsuarioToken) {
    return this.svc.agregarInscripcion(id, dto, u.nombre);
  }

  /** Cambiar el descuento de una inscripción (ej: al momento de pagar). */
  @Patch('inscripciones/:id/descuento')
  cambiarDescuento(@Param('id', ParseIntPipe) id: number, @Body() dto: CambiarDescuentoDto) {
    return this.svc.cambiarDescuento(id, dto.descuento, dto.autorizadoPor);
  }

  @Get(':id')
  detalle(@Param('id', ParseIntPipe) id: number) {
    return this.svc.detalle(id);
  }

  @Patch(':id')
  actualizar(@Param('id', ParseIntPipe) id: number, @Body() dto: ActualizarPersonaDto) {
    return this.svc.actualizar(id, dto);
  }

  @Post(':id/nueva-clave')
  nuevaClave(@Param('id', ParseIntPipe) id: number) {
    return this.svc.resetearClave(id);
  }

  @Post(':id/regenerar-carnet')
  regenerar(@Param('id', ParseIntPipe) id: number) {
    return this.svc.regenerarCarnet(id);
  }

  /** Certificado de discapacidad: foto o PDF. */
  @Post(':id/certificado')
  @UseInterceptors(FileInterceptor('archivo', subida('certificados')))
  certificado(@Param('id', ParseIntPipe) id: number, @UploadedFile() archivo?: Express.Multer.File) {
    if (!archivo) throw new BadRequestException('Adjuntá una foto o un PDF del certificado');
    return this.svc.guardarArchivo(id, 'certificadoArchivo', archivo.filename);
  }

  @Get(':id/certificado')
  async verCertificado(@Param('id', ParseIntPipe) id: number, @Res() res: Response) {
    enviarArchivo(res, 'certificados', await this.svc.archivo(id));
  }

  /** Comprobante del descuento (certificado de alumno, recibo de sueldo…). */
  @Post('inscripciones/:id/descuento')
  @UseInterceptors(FileInterceptor('archivo', subida('descuentos')))
  descuento(@Param('id', ParseIntPipe) id: number, @UploadedFile() archivo?: Express.Multer.File) {
    if (!archivo) throw new BadRequestException('Adjuntá el comprobante del descuento');
    return this.svc.guardarArchivoDescuento(id, archivo.filename);
  }

  @Get('inscripciones/:id/descuento')
  async verDescuento(@Param('id', ParseIntPipe) id: number, @Res() res: Response) {
    enviarArchivo(res, 'descuentos', await this.svc.archivoDescuento(id));
  }
}

@Controller()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin')
export class PagosController {
  constructor(private readonly svc: PagosService) {}

  /** Una pestaña de Pagos, paginada (antes traía todas las inscripciones juntas). */
  @Get('pagos')
  pagina(@Query() f: FiltroPagosDto) {
    return this.svc.pagina(f);
  }

  @Get('pagos/resumen')
  resumen() {
    return this.svc.resumen();
  }

  /** Cuota básica mensual de la persona: pagó / no pagó. */
  @Patch('pagos/cuota/:personaId')
  cuota(@Param('personaId', ParseIntPipe) id: number, @Body() dto: PagoMesDto, @Usuario() u: UsuarioToken) {
    return this.svc.marcarCuota(id, dto.pago, u.nombre);
  }

  @Patch('pagos/mes/:inscripcionId')
  pagoMes(@Param('inscripcionId', ParseIntPipe) id: number, @Body() dto: PagoMesDto, @Usuario() u: UsuarioToken) {
    return this.svc.marcarPagoMes(id, dto.pago, u.nombre);
  }

  @Post('pagos/nuevo-mes')
  nuevoMes() {
    return this.svc.nuevoMes();
  }

  /** Pileta y colonia. Formulario con importe, medio, fecha y comprobante (opcional). */
  @Post('pagos/inscripcion/:inscripcionId')
  @UseInterceptors(FileInterceptor('archivo', subida('pagos')))
  registrar(
    @Param('inscripcionId', ParseIntPipe) id: number,
    @Body() dto: RegistrarPagoDto,
    @Usuario() u: UsuarioToken,
    @UploadedFile() archivo?: Express.Multer.File,
  ) {
    return this.svc.registrarPago(id, { ...dto, archivo: archivo?.filename ?? null, quien: u.nombre });
  }

  @Get('pagos/:id/archivo')
  async archivoPago(@Param('id', ParseIntPipe) id: number, @Res() res: Response) {
    enviarArchivo(res, 'pagos', await this.svc.archivoPago(id));
  }

  @Get('comprobantes')
  comprobantes(@Query('estado') estado?: string) {
    return this.svc.comprobantes(estado);
  }

  @Post('comprobantes/:id/aprobar')
  aprobar(@Param('id', ParseIntPipe) id: number, @Usuario() u: UsuarioToken) {
    return this.svc.aprobar(id, u.nombre);
  }

  @Post('comprobantes/:id/rechazar')
  rechazar(@Param('id', ParseIntPipe) id: number, @Body() dto: RechazoDto) {
    return this.svc.rechazar(id, dto.motivo, dto.mensaje);
  }
}

/** Archivos de comprobantes: los ve el admin o la misma persona. */
@Controller('comprobantes')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ComprobantesArchivoController {
  constructor(private readonly svc: PagosService) {}

  @Roles('admin', 'usuario')
  @Get(':id/archivo')
  async archivo(@Param('id', ParseIntPipe) id: number, @Usuario() u: UsuarioToken, @Res() res: Response) {
    const nombre = await this.svc.archivoComprobante(id, u.rol === 'usuario' ? u.personaId ?? -1 : null);
    enviarArchivo(res, 'comprobantes', nombre);
  }
}

/** Lo que ve cada persona desde su cuenta. */
@Controller('mi')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('usuario')
export class MiController {
  constructor(private readonly personas: PersonasService, private readonly pagos: PagosService) {}

  private id(u: UsuarioToken) {
    if (!u.personaId) throw new ForbiddenException('Tu cuenta no está asociada a una persona');
    return u.personaId;
  }

  @Get()
  async yo(@Usuario() u: UsuarioToken) {
    const id = this.id(u);
    const [datos, comprobantes] = await Promise.all([this.personas.detalle(id), this.pagos.misComprobantes(id)]);
    return { ...datos, comprobantes };
  }

  @Post('comprobantes')
  @UseInterceptors(FileInterceptor('archivo', subida('comprobantes')))
  subir(@Usuario() u: UsuarioToken, @Body() dto: SubirComprobanteDto, @UploadedFile() archivo?: Express.Multer.File) {
    if (!archivo) throw new BadRequestException('Adjuntá la foto o el PDF del comprobante');
    return this.pagos.subir(this.id(u), dto, archivo.filename);
  }
}

@Controller('carnets')
export class CarnetsController {
  constructor(private readonly svc: PersonasService) {}

  /** Lo abre el QR. Cualquiera puede consultarlo, pero los datos solo se ven con sesión de personal. */
  /** Padrón para verificar sin señal (solo portería y administración). */
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin', 'control')
  @Get('padron')
  padron() {
    return this.svc.padron();
  }

  @UseGuards(JwtOpcionalGuard)
  @Get('verificar/:token')
  verificar(@Param('token') token: string, @Usuario() u: UsuarioToken | null) {
    return this.svc.verificar(token, u?.rol ?? null);
  }
}
