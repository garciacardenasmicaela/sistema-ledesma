export interface Colegio {
  id: number;
  nombre: string;
  contacto: string | null;
  codigo: string;
  linkToken: string;
  estado: 'esperando' | 'por_aprobar' | 'aprobado' | 'rechazado';
  alumnos: number;
  total: number;
  precio: number;
  tieneComprobante: boolean;
  enviadoEn: string | null;
  aprobadoEn: string | null;
}

export interface AlumnoColegio {
  dni: string;
  apellido: string;
  nombre: string;
  fechaNacimiento: string | null;
}

export interface ColegioDetalle {
  id: number;
  nombre: string;
  codigo: string;
  estado: string;
  enviadoEn: string | null;
  aprobadoEn: string | null;
  precio: number;
  total: number;
  alumnos: AlumnoColegio[];
}

/** Lo que ve el colegio al abrir su link */
export interface ColegioPublico {
  nombre: string;
  codigo: string;
  estado: string;
  precio: number;
  total: number;
  alumnos: AlumnoColegio[];
}
