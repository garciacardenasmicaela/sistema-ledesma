import { ArrayMinSize, IsArray, IsEmail, IsIn, IsInt, IsNotEmpty, IsOptional, IsString, Matches, MaxLength, Min, ValidateIf } from 'class-validator';
import { DIAS } from '../entidades';

const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

export class ActividadDto {
  @IsString() @IsNotEmpty({ message: 'Falta el nombre' }) @MaxLength(80) nombre: string;
  @IsIn(['interna', 'externa']) tipo: 'interna' | 'externa';
  @IsOptional() @IsInt() profesorId?: number | null;
  @IsInt({ message: 'Elegí el espacio' }) espacioId: number;
  @IsArray() @ArrayMinSize(1, { message: 'Elegí al menos un día' }) @IsIn([...DIAS], { each: true }) dias: string[];
  @Matches(HORA, { message: 'Hora de inicio inválida' }) horaDesde: string;
  @Matches(HORA, { message: 'Hora de fin inválida' }) horaHasta: string;
  @IsInt() @Min(1, { message: 'El cupo tiene que ser mayor a 0' }) cupo: number;
}

export class AgregarAlumnoDto {
  @Matches(/^\d{7,8}$/, { message: 'Escribí el DNI sin puntos' }) dni: string;
}

export class ProfesorDto {
  @Matches(/^\d{7,8}$/, { message: 'El DNI tiene que tener 7 u 8 números' }) dni: string;
  @IsString() @IsNotEmpty({ message: 'Falta el apellido' }) @MaxLength(80) apellido: string;
  @IsString() @IsNotEmpty({ message: 'Falta el nombre' }) @MaxLength(80) nombre: string;
  @IsOptional() @IsString() @MaxLength(30) telefono?: string;
  @IsOptional() @ValidateIf((o) => !!o.email) @IsEmail({}, { message: 'El email no es válido' }) email?: string;
  @IsIn(['municipal', 'externo']) tipo: 'municipal' | 'externo';
}

export class PerfilProfesorDto {
  @IsOptional() @IsString() @MaxLength(30) telefono?: string;
  @IsOptional() @ValidateIf((o) => !!o.email) @IsEmail({}, { message: 'El email no es válido' }) email?: string;
  @IsOptional() @IsString() @MaxLength(1000) bio?: string;
}

export class SolicitudDto {
  @IsIn(['cambio', 'nueva']) tipo: 'cambio' | 'nueva';
  @ValidateIf((o) => o.tipo === 'cambio') @IsInt({ message: 'Elegí la disciplina' }) actividadId?: number;
  @ValidateIf((o) => o.tipo === 'nueva') @IsString() @IsNotEmpty({ message: 'Elegí la disciplina' }) @MaxLength(80) nombre?: string;
  @ValidateIf((o) => o.tipo === 'nueva') @IsInt({ message: 'Elegí el espacio' }) espacioId?: number;
  @IsArray() @ArrayMinSize(1, { message: 'Elegí al menos un día' }) @IsIn([...DIAS], { each: true }) dias: string[];
  @Matches(HORA, { message: 'Hora de inicio inválida' }) horaDesde: string;
  @Matches(HORA, { message: 'Hora de fin inválida' }) horaHasta: string;
  @ValidateIf((o) => o.tipo === 'nueva') @IsInt() @Min(1) cupo?: number;
}
