import { EstadoPago } from './persona.model';

export interface Actividad {
  id: number;
  nombre: string;
  tipo: 'interna' | 'externa';
  dias: string[];
  horaDesde: string;
  horaHasta: string;
  horario: string;
  cupo: number;
  inscriptos: number;
  sinPagar: number;
  espacioId: number;
  espacio: string;
  profesorId: number | null;
  profesor: string | null;
}

export interface NuevaActividad {
  nombre: string;
  tipo: 'interna' | 'externa';
  profesorId: number | null;
  espacioId: number;
  cupo: number;
  dias: string[];
  horaDesde: string;
  horaHasta: string;
}

export interface Alumno {
  id: number;
  inscripcionId: number;
  dni: string;
  apellido: string;
  nombre: string;
  edad: number;
  telefono: string;
  estado: EstadoPago;
}

export interface Evento {
  tipo: 'actividad' | 'alquiler';
  id: number;
  titulo: string;
  sub: string;
  desde: string;
  hasta: string;
  espacioId: number;
  espacio: string;
  inscriptos: number;
  cupo: number;
}

export interface Semana {
  lunes: string;
  sabado: string;
  dias: { fecha: string; codigo: string; eventos: Evento[] }[];
}
