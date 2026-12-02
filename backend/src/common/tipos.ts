export type Rol = 'admin' | 'profesor' | 'usuario' | 'control';

export interface UsuarioToken {
  sub: number;
  rol: Rol;
  nombre: string;
  personaId: number | null;
  profesorId: number | null;
}
