import { Actividad } from './actividad.model';
import { EstadoPago } from './persona.model';

export interface ResumenInicio {
  kpis: { habilitados: number; porAprobar: number; vencenSemana: number; sinPagar: number };
  pendientes: { tipo: string; titulo: string; detalle: string; monto: number | null; link: string }[];
  proximos: { personaId: number; apellido: string; nombre: string; telefono: string; detalle: string; vence: string }[];
  maniana: { fecha: string; clases: Actividad[] };
  porActividad: { id: number; nombre: string; inscriptos: number; cupo: number }[];
  pileta: number;
  colonia: { ocupados: number; cupo: number };
}

export interface Reporte {
  total: number;
  porServicio: { actividad: number; pileta: number; colonia: number };
  porEstado: Record<EstadoPago, number>;
  pagosMes: number;
  comprobantesPendientes: number;
  colonia: { ocupados: number; cupo: number };
  actividades: Actividad[];
  temporadas: {
    pileta: { inscripciones: number; familiares: number; temporada: number };
    colonia: { familiasConHermanos: number };
  };
}
