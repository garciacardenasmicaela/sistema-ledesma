import { Transform, Type } from 'class-transformer';
import {
  IsBoolean, IsDateString, IsIn, IsInt, IsNotEmpty, IsNumber, IsOptional, IsString, Matches, Max, MaxLength, Min, ValidateIf,
} from 'class-validator';
import type { Servicio } from '../entidades';

/** Servicio al que se inscribe (persona nueva o una que ya está en el sistema). */
export class AgregarInscripcionDto {
  @IsIn(['actividad', 'pileta', 'colonia'], { message: 'Elegí a qué se inscribe' }) servicio: Servicio;
  /** Opcional: en administración se inscribe a "Actividades" en general; cada profe la suma a su clase. */
  @IsOptional() @IsInt() actividadId?: number;
  @ValidateIf((o) => o.servicio === 'pileta') @IsIn(['pm', 'pt', 'f2m', 'f4m', 'f2t', 'f4t'], { message: 'Elegí el plan' }) plan?: string;
  @IsOptional() @IsString() @MaxLength(2000) integrantes?: string;
  @IsOptional() @IsInt() @Min(1) @Max(6) hermanos?: number;
  @IsOptional() @IsString() @MaxLength(10) descuento?: string;
  @IsOptional() @IsString() @MaxLength(100) autorizadoPor?: string;
  /** ¿Pagó en el momento de inscribirse? (las personas con discapacidad no pagan) */
  @IsOptional() @IsBoolean() pago?: boolean;
  @IsOptional() @IsIn(['Efectivo', 'Transferencia', 'Depósito']) medioPago?: string;
}

export class CrearPersonaDto extends AgregarInscripcionDto {
  @Matches(/^\d{7,8}$/, { message: 'El DNI tiene que tener 7 u 8 números, sin puntos' }) dni: string;
  @IsString() @IsNotEmpty({ message: 'Falta el apellido' }) @MaxLength(80) apellido: string;
  @IsString() @IsNotEmpty({ message: 'Falta el nombre' }) @MaxLength(80) nombre: string;
  @IsOptional() @IsString() @MaxLength(150) domicilio?: string;
  @IsOptional() @IsString() @MaxLength(80) obraSocial?: string;
  @IsDateString({}, { message: 'Falta la fecha de nacimiento' })
  @ValidateIf((o) => !!o.fechaNacimiento)
  @Matches(/^(19[2-9]\d|20\d\d)-/, { message: 'Revisá la fecha de nacimiento' })
  fechaNacimiento: string;
  @IsString() @IsNotEmpty({ message: 'Falta el teléfono' }) @MaxLength(30) telefono: string;
  @IsOptional() @IsString() @MaxLength(30) telefonoDe?: string;

  @IsBoolean() discapacidad: boolean;
  /** Persona autorizada por el director: no paga ninguna actividad */
  @IsOptional() @IsBoolean() autorizadaDirector?: boolean;
  @ValidateIf((o) => o.discapacidad) @IsString() @IsNotEmpty({ message: 'Indicá el tipo de discapacidad' }) tipoDiscapacidad?: string;
}

export class CambiarDescuentoDto {
  @IsString() @MaxLength(10) descuento: string;
  @IsOptional() @IsString() @MaxLength(100) autorizadoPor?: string;
}

export class ActualizarPersonaDto {
  @IsOptional() @IsString() @MaxLength(150) domicilio?: string;
  @IsOptional() @IsString() @MaxLength(80) obraSocial?: string;
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(30) telefono?: string;
  @IsOptional() @IsString() @MaxLength(30) telefonoDe?: string;
  @IsOptional() @IsBoolean() autorizadaDirector?: boolean;
}

export class PagoMesDto {
  @IsBoolean() pago: boolean;
}

/** Llega como formulario (multipart), por eso se convierten los números. */
export class RegistrarPagoDto {
  @Type(() => Number) @IsNumber({}, { message: 'Ingresá el importe' }) @Min(1, { message: 'Ingresá el importe' }) @Max(100_000_000, { message: 'El importe es demasiado alto' }) monto: number;
  @IsOptional() @IsIn(['Transferencia', 'Depósito', 'Efectivo']) medio?: string;
  @IsOptional() @IsDateString() fecha?: string;
}

export class RechazoDto {
  @IsString() @IsNotEmpty() @MaxLength(200) motivo: string;
  @IsOptional() @IsString() @MaxLength(500) mensaje?: string;
}

export class SubirComprobanteDto {
  @Type(() => Number) @IsInt() inscripcionId: number;
  @Type(() => Number) @IsNumber({}, { message: 'Escribí el importe que pagaste' }) @Min(1, { message: 'Escribí el importe que pagaste' }) @Max(100_000_000, { message: 'El importe es demasiado alto' }) monto: number;
  @IsDateString({}, { message: 'Indicá la fecha del pago' }) fecha: string;
}

export class FiltroPersonasDto {
  @IsOptional() @IsString() @MaxLength(80) q?: string;
  @IsOptional() @IsIn(['actividad', 'pileta', 'colonia']) servicio?: Servicio;
  @IsOptional() @IsIn(['aldia', 'proximo', 'pago', 'exento', 'vencido', 'pendiente', 'nopago']) estado?: string;
  
  @IsOptional() @Transform(({ value }) => value === 'true' || value === true) @IsBoolean() habilitados?: boolean;
  /** Paginado opcional: si viene `pagina`, la respuesta es { items, total, pagina, porPagina }. */
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) pagina?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(200) porPagina?: number;
  @IsOptional() @IsIn(['reciente', 'apellido']) orden?: 'reciente' | 'apellido';
}

/** Pestaña de la pantalla Pagos, paginada en el servidor. */
export class FiltroPagosDto {
  @IsIn(['talonario', 'proximo', 'vencido', 'pendiente', 'aldia']) tab: 'talonario' | 'proximo' | 'vencido' | 'pendiente' | 'aldia';
  @IsOptional() @IsString() @MaxLength(80) q?: string;
  @IsOptional() @IsIn(['pago', 'nopago']) pagoMes?: 'pago' | 'nopago';
  @IsOptional() @Type(() => Number) @IsInt() actividadId?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) pagina?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(200) porPagina?: number;
}
