import { Body, Controller, Delete, Get, Param, ParseEnumPipe, ParseIntPipe, Patch, Post, Put, UseGuards } from '@nestjs/common';
import { hoyISO } from '../common/fechas';
import { CierresService } from '../historiales/cierres.service';
import { Type } from 'class-transformer';
import { IsArray, IsBoolean, IsDateString, IsInt, IsNotEmpty, IsNumber, IsOptional, IsString, Max, MaxLength, Min, ValidateNested } from 'class-validator';
import { JwtAuthGuard } from '../common/jwt.guards';
import { Roles } from '../common/roles.decorator';
import { RolesGuard } from '../common/roles.guard';
import { CatalogoService } from './catalogo.service';

class TarifaDto {
  @IsString() @MaxLength(10) codigo: string;
  @IsNumber({}, { message: 'Escribí un monto válido' }) @Min(0, { message: 'Los montos no pueden ser negativos' }) @Max(100_000_000) pesos: number;
}
class TarifasDto {
  @IsArray() @ValidateNested({ each: true }) @Type(() => TarifaDto) tarifas: TarifaDto[];
}
class DescuentoDto {
  @IsString() @IsNotEmpty({ message: 'Escribí de qué se trata el descuento' }) @MaxLength(80) nombre: string;
  @IsInt({ message: 'El porcentaje tiene que ser un número entero' }) @Min(1) @Max(100) pct: number;
  @IsOptional() @IsString() @MaxLength(200) requisito?: string;
}
class DisciplinaDto {
  @IsOptional() @IsString() @MaxLength(80) nombre?: string;
  @IsOptional() @IsBoolean() activa?: boolean;
}
class EspacioDto {
  @IsOptional() @IsString() @MaxLength(80) nombre?: string;
  @IsOptional() @IsBoolean() activo?: boolean;
}
class AjustesDto {
  @IsOptional() @IsString() @MaxLength(60) telefono?: string;
  @IsOptional() @IsString() @MaxLength(150) direccion?: string;
  @IsOptional() @IsString() @MaxLength(150) horario?: string;
  @IsOptional() @IsString() @MaxLength(450) mensajeVencimiento?: string;
}
class TemporadaDto {
  @IsOptional() @IsDateString() inicio?: string;
  @IsOptional() @IsDateString() fin?: string;
  @IsOptional() @IsBoolean() abierta?: boolean;
  @IsOptional() @IsInt() @Min(1) cupo?: number;
  @IsOptional() @IsString() nombre?: string;
}

@Controller('catalogo')
@UseGuards(JwtAuthGuard, RolesGuard)
export class CatalogoController {
  constructor(private readonly svc: CatalogoService, private readonly cierres: CierresService) {}

  /** Espacios, tarifas con precio, temporadas y listas fijas. */
  @Get()
  todo() {
    return this.svc.todo();
  }

  @Roles('admin')
  @Put('tarifas')
  tarifas(@Body() dto: TarifasDto) {
    return this.svc.guardarTarifas(dto.tarifas);
  }

  // ---------------------------------------------------------------- descuentos
  @Roles('admin')
  @Post('descuentos')
  crearDescuento(@Body() dto: DescuentoDto) {
    return this.svc.guardarDescuento(null, dto);
  }

  @Roles('admin')
  @Put('descuentos/:codigo')
  editarDescuento(@Param('codigo') codigo: string, @Body() dto: DescuentoDto) {
    return this.svc.guardarDescuento(codigo, dto);
  }

  @Roles('admin')
  @Delete('descuentos/:codigo')
  borrarDescuento(@Param('codigo') codigo: string) {
    return this.svc.borrarDescuento(codigo);
  }

  // ---------------------------------------------------------------- disciplinas
  @Roles('admin')
  @Get('disciplinas')
  disciplinas() {
    return this.svc.disciplinas();
  }

  @Roles('admin')
  @Post('disciplinas')
  crearDisciplina(@Body() dto: DisciplinaDto) {
    return this.svc.guardarDisciplina(null, dto.nombre ?? '');
  }

  @Roles('admin')
  @Patch('disciplinas/:id')
  async editarDisciplina(@Param('id', ParseIntPipe) id: number, @Body() dto: DisciplinaDto) {
    if (dto.nombre !== undefined) await this.svc.guardarDisciplina(id, dto.nombre);
    if (dto.activa !== undefined) await this.svc.estadoDisciplina(id, dto.activa);
    return { ok: true };
  }

  @Roles('admin')
  @Patch('temporadas/:tipo')
  async temporada(@Param('tipo', new ParseEnumPipe(['pileta', 'colonia'])) tipo: 'pileta' | 'colonia', @Body() dto: TemporadaDto) {
    if (dto.inicio || dto.fin) {
      // si la temporada anterior ya terminó y todavía no se cerró, se cierra primero (historial + bajas)
      await this.cierres.cerrarTemporada(tipo, false);
      // cargar fechas nuevas que todavía no terminaron abre la temporada sola
      if (dto.abierta === undefined && dto.fin && dto.fin.slice(0, 10) >= hoyISO()) dto.abierta = true;
    }
    return this.svc.actualizarTemporada(tipo, dto);
  }

  @Roles('admin')
  @Post('espacios')
  crearEspacio(@Body() dto: EspacioDto) {
    return this.svc.crearEspacio(dto.nombre ?? '');
  }

  @Roles('admin')
  @Patch('espacios/:id')
  editarEspacio(@Param('id', ParseIntPipe) id: number, @Body() dto: EspacioDto) {
    return this.svc.editarEspacio(id, dto);
  }

  @Roles('admin')
  @Put('ajustes')
  ajustes(@Body() dto: AjustesDto) {
    return this.svc.guardarAjustes(dto);
  }
}

/** Datos de contacto del complejo para la pantalla de ingreso (sin sesión). */
@Controller('publico')
export class PublicoAjustesController {
  constructor(private readonly svc: CatalogoService) {}

  @Get('ajustes')
  async ajustes() {
    const a = await this.svc.ajustes();
    return { telefono: a.telefono, direccion: a.direccion, horario: a.horario };
  }
}
