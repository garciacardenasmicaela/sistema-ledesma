export interface Profesor {
  id: number;
  dni: string;
  apellido: string;
  nombre: string;
  nombreCompleto: string;
  telefono: string | null;
  email: string | null;
  bio: string | null;
  tipo: 'municipal' | 'externo';
  estado: 'pendiente' | 'aprobado' | 'rechazado';
  foto: string | null;
  disciplinas: string[];
  usuario: string | null;
}

export interface NuevoProfesor {
  dni: string;
  apellido: string;
  nombre: string;
  telefono: string;
  email: string;
  tipo: string;
}

export interface PerfilProfesor {
  telefono: string;
  email: string;
  bio: string;
}

export interface Solicitud {
  id: number;
  tipo: 'cambio' | 'nueva';
  tipoTexto: string;
  detalle: string;
  estado: 'pendiente' | 'aprobada' | 'rechazada';
  creadaEn: string;
  profesor: { id: number; nombre: string; tipo: 'municipal' | 'externo'; estado: string };
}

/** Pedido del profe: cambio de horario o disciplina nueva */
export interface NuevaSolicitud {
  tipo: 'cambio' | 'nueva';
  actividadId?: number;
  nombre?: string;
  espacioId?: number;
  cupo?: number;
  dias: string[];
  horaDesde: string;
  horaHasta: string;
}
