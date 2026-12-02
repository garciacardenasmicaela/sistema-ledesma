export type Rol = 'admin' | 'profesor' | 'usuario' | 'control';

export interface UsuarioSesion {
  sub: number;
  rol: Rol;
  nombre: string;
  personaId: number | null;
  profesorId: number | null;
}

/**
 * Datos de la sesión para mostrar en pantalla. El token NO está acá: viaja en una cookie httpOnly
 * que el navegador manda solo y que ningún script puede leer.
 */
export interface Sesion {
  usuario: UsuarioSesion;
  debeCambiarClave: boolean;
  expira?: string;
}

export interface Credenciales {
  usuario: string;
  claveTemporal: string;
}
