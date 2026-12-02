import { HttpErrorResponse } from '@angular/common/http';
import { EstadoPago, Tono } from '@core/models';

export const ESTADOS: Record<EstadoPago, { texto: string; tono: Tono }> = {
  aldia: { texto: 'Al día', tono: 'ok' },
  proximo: { texto: 'Vence pronto', tono: 'warn' },
  pago: { texto: 'Pagó el mes', tono: 'ok' },
  exento: { texto: 'Sin cargo', tono: 'info' },
  vencido: { texto: 'Vencido', tono: 'bad' },
  pendiente: { texto: 'Pago pendiente', tono: 'gray' },
  nopago: { texto: 'No pagó el mes', tono: 'bad' },
};
export const HABILITADOS: EstadoPago[] = ['aldia', 'proximo', 'pago', 'exento'];
export const SERVICIOS = { actividad: 'Actividades', pileta: 'Pileta', colonia: 'Colonia' } as const;
export const DIAS = ['Lun', 'Mar', 'Mie', 'Jue', 'Vie', 'Sab'];
export const DIA_TEXTO: Record<string, string> = { Lun: 'Lun', Mar: 'Mar', Mie: 'Mié', Jue: 'Jue', Vie: 'Vie', Sab: 'Sáb', Dom: 'Dom' };
export const DIA_LARGO: Record<string, string> = { Lun: 'Lunes', Mar: 'Martes', Mie: 'Miércoles', Jue: 'Jueves', Vie: 'Viernes', Sab: 'Sábado', Dom: 'Domingo' };
export const TELEFONO_DE = ['Titular', 'Madre', 'Padre', 'Tutor/a', 'Otro familiar'];

/** Saca el mensaje de error que manda el servidor */
export function mensajeError(e: unknown, porDefecto = 'Ocurrió un error. Probá de nuevo.'): string {
  const r = e as HttpErrorResponse;
  const m = r?.error?.message;
  if (Array.isArray(m)) return m.join('. ');
  if (typeof m === 'string') return m;
  if (r?.status === 0) return 'No se pudo conectar con el servidor.';
  return porDefecto;
}

export const fecha = (iso: string | null | undefined) => (iso ? iso.slice(0, 10).split('-').reverse().join('/') : '—');
export const fechaCorta = (iso: string) => fecha(iso).slice(0, 5);
export const dni = (d: string | null | undefined) => String(d ?? '').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
export const pesos = (n: number | null | undefined) => '$ ' + Math.round(n ?? 0).toLocaleString('es-AR');

export const hoyISO = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Argentina/Tucuman' });
const utc = (iso: string) => { const [y, m, d] = iso.slice(0, 10).split('-').map(Number); return Date.UTC(y, m - 1, d); };
export const diasHasta = (iso: string) => Math.round((utc(iso) - utc(hoyISO())) / 864e5);
export const sumarDias = (iso: string, n: number) => new Date(utc(iso) + n * 864e5).toISOString().slice(0, 10);
export const diaCodigo = (iso: string) => ['Dom', 'Lun', 'Mar', 'Mie', 'Jue', 'Vie', 'Sab'][new Date(utc(iso)).getUTCDay()];

/** "hoy", "mañana", "en 3 días", "hace 2 días" */
export function cuando(iso: string | null | undefined) {
  if (!iso) return '';
  const n = diasHasta(iso);
  return n === 0 ? 'hoy' : n === 1 ? 'mañana' : n === -1 ? 'ayer' : n > 0 ? `en ${n} días` : `hace ${-n} días`;
}
export function fechaLarga(iso: string) {
  const s = new Date(utc(iso) + 12 * 36e5).toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  return s.charAt(0).toUpperCase() + s.slice(1);
}
export const horario = (a: { dias: string[]; horaDesde: string; horaHasta: string }) =>
  `${a.dias.map((d) => DIA_TEXTO[d] ?? d).join(', ')} · ${a.horaDesde} a ${a.horaHasta}`;
export const sinAcentos = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
export const iniciales = (n: string) => n.split(' ').filter(Boolean).slice(0, 2).map((s) => s[0]).join('').toUpperCase();
export const toMin = (t: string) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };

/** Coincide por DNI (si son números) o por nombre y apellido, sin acentos */
export function coincide(q: string, p: { dni: string; apellido: string; nombre: string }) {
  const s = sinAcentos(q.trim().replace(/\./g, ''));
  if (!s) return true;
  if (/^\d+$/.test(s)) return p.dni.includes(s);
  return sinAcentos(`${p.apellido} ${p.nombre}`).includes(s) || sinAcentos(`${p.nombre} ${p.apellido}`).includes(s);
}

/** FormData con un solo archivo en el campo "archivo" */
export function archivoForm(archivo: File, campo = 'archivo') {
  const fd = new FormData();
  fd.append(campo, archivo);
  return fd;
}
