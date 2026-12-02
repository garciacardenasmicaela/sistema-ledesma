import {
  BadRequestException, Body, Controller, Delete, ForbiddenException, Get, Param, ParseIntPipe, Patch, Post, Put, Query, Res, UploadedFile, UseGuards, UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { enviarArchivo, subida } from '../common/archivos';
import { JwtAuthGuard } from '../common/jwt.guards';
import { Roles } from '../common/roles.decorator';
import { RolesGuard } from '../common/roles.guard';
import type { UsuarioToken } from '../common/tipos';
import { Usuario } from '../common/usuario.decorator';
import { ActividadesService } from './actividades.service';
import { ActividadDto, AgregarAlumnoDto, PerfilProfesorDto, ProfesorDto, SolicitudDto } from './dto';
import { ProfesoresService } from './profesores.service';

const idProfe = (u: UsuarioToken) => {
  if (!u.profesorId) throw new ForbiddenException('Tu cuenta no es de profesor');
  return u.profesorId;
};

@Controller('actividades')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ActividadesController {
  constructor(private readonly svc: ActividadesService) {}

  @Get()
  listar() {
    return this.svc.listar();
  }

  @Roles('profesor')
  @Get('mias')
  mias(@Usuario() u: UsuarioToken) {
    return this.svc.listar({ profesorId: idProfe(u) });
  }

  @Roles('admin')
  @Post()
  crear(@Body() dto: ActividadDto) {
    return this.svc.crear(dto);
  }

  @Roles('admin')
  @Put(':id')
  editar(@Param('id', ParseIntPipe) id: number, @Body() dto: ActividadDto) {
    return this.svc.editar(id, dto);
  }

  @Roles('admin')
  @Delete(':id')
  eliminar(@Param('id', ParseIntPipe) id: number) {
    return this.svc.eliminar(id);
  }

  @Roles('admin', 'profesor')
  @Get(':id/alumnos')
  alumnos(@Param('id', ParseIntPipe) id: number, @Usuario() u: UsuarioToken) {
    return this.svc.alumnos(id, u);
  }

  @Roles('admin', 'profesor')
  @Post(':id/alumnos')
  agregar(@Param('id', ParseIntPipe) id: number, @Body() dto: AgregarAlumnoDto, @Usuario() u: UsuarioToken) {
    return this.svc.agregarAlumno(id, dto.dni, u);
  }

  @Roles('admin', 'profesor')
  @Delete(':id/alumnos/:personaId')
  quitar(@Param('id', ParseIntPipe) id: number, @Param('personaId', ParseIntPipe) personaId: number, @Usuario() u: UsuarioToken) {
    return this.svc.quitarAlumno(id, personaId, u);
  }
}

@Controller('profesores')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ProfesoresController {
  constructor(private readonly svc: ProfesoresService) {}

  @Roles('admin')
  @Get()
  listar() {
    return this.svc.listar();
  }

  @Roles('admin')
  @Post()
  crear(@Body() dto: ProfesorDto) {
    return this.svc.crear(dto);
  }

  @Roles('profesor')
  @Get('yo')
  yo(@Usuario() u: UsuarioToken) {
    return this.svc.uno(idProfe(u));
  }

  @Roles('profesor')
  @Patch('yo')
  perfil(@Usuario() u: UsuarioToken, @Body() dto: PerfilProfesorDto) {
    return this.svc.perfil(idProfe(u), dto);
  }

  @Roles('profesor')
  @Post('yo/foto')
  @UseInterceptors(FileInterceptor('archivo', subida('fotos', true)))
  foto(@Usuario() u: UsuarioToken, @UploadedFile() archivo?: Express.Multer.File) {
    if (!archivo) throw new BadRequestException('Elegí una foto');
    return this.svc.foto(idProfe(u), archivo.filename);
  }

  @Roles('admin')
  @Patch(':id')
  editar(@Param('id', ParseIntPipe) id: number, @Body() dto: Partial<ProfesorDto>) {
    return this.svc.editar(id, dto);
  }

  @Roles('admin')
  @Post(':id/nueva-clave')
  nuevaClave(@Param('id', ParseIntPipe) id: number) {
    return this.svc.nuevaClave(id);
  }
}

@Controller('solicitudes')
@UseGuards(JwtAuthGuard, RolesGuard)
export class SolicitudesController {
  constructor(private readonly svc: ProfesoresService) {}

  @Roles('admin', 'profesor')
  @Get()
  listar(@Usuario() u: UsuarioToken) {
    return this.svc.solicitudes(u.rol === 'profesor' ? idProfe(u) : undefined);
  }

  @Roles('profesor')
  @Post()
  crear(@Usuario() u: UsuarioToken, @Body() dto: SolicitudDto) {
    return this.svc.solicitar(idProfe(u), dto);
  }

  @Roles('admin')
  @Post(':id/aprobar')
  aprobar(@Param('id', ParseIntPipe) id: number, @Query('forzar') forzar?: string) {
    return this.svc.aprobar(id, forzar === '1');
  }

  @Roles('admin')
  @Post(':id/rechazar')
  rechazar(@Param('id', ParseIntPipe) id: number) {
    return this.svc.rechazar(id);
  }
}

/** Fotos de los profes: se muestran en el carnet (nombre al azar, sin datos sensibles). */
@Controller('fotos')
export class FotosController {
  @Get(':nombre')
  foto(@Param('nombre') nombre: string, @Res() res: Response) {
    enviarArchivo(res, 'fotos', nombre);
  }
}
