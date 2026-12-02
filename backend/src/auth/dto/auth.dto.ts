import { IsIn, IsNotEmpty, IsString, MaxLength, MinLength, IsBoolean } from 'class-validator';

export class LoginDto {
  @IsString() @IsNotEmpty() usuario: string;
  @IsString() @IsNotEmpty() clave: string;
}

export class CambiarClaveDto {
  @IsString() @IsNotEmpty() actual: string;
  @IsString() @MinLength(6, { message: 'La clave nueva tiene que tener al menos 6 caracteres' }) nueva: string;
}

/** Cuentas que crea el admin: portería (control) u otro administrador. */
export class CrearCuentaDto {
  @IsString() @IsNotEmpty() @MaxLength(50) usuario: string;
  @IsString() @IsNotEmpty() @MaxLength(120) nombreVisible: string;
  @IsIn(['admin', 'control']) rol: 'admin' | 'control';
}

export class EstadoCuentaDto {
  @IsBoolean() activa: boolean;
}
