import { HttpClient, HttpContext } from '@angular/common/http';
import { conMensaje, SIN_SPINNER } from '@core/http/contexto';
import { inject, Injectable } from '@angular/core';
import { ComprobanteAdmin, FilaPago, FiltroPagos, Pagina, Rechazo, ResumenPagos } from '@core/models';

/** Cuotas de actividades (talonario), pagos de pileta y colonia y comprobantes. */
@Injectable({ providedIn: 'root' })
export class PagosService {
  private http = inject(HttpClient);

  /** Una pestaña de Pagos, filtrada y paginada en el servidor. */
  pagina(f: FiltroPagos) {
    const params: Record<string, string> = {};
    for (const [k, v] of Object.entries(f)) if (v !== undefined && v !== null && v !== '' && v !== 0) params[k] = String(v);
    return this.http.get<Pagina<FilaPago>>('/api/pagos', { params, context: new HttpContext().set(SIN_SPINNER, true) });
  }
  /** Cuántas inscripciones hay en cada pestaña. */
  resumen() {
    return this.http.get<ResumenPagos>('/api/pagos/resumen', { context: new HttpContext().set(SIN_SPINNER, true) });
  }
  /** Cuota básica mensual de la persona. */
  marcarCuota(personaId: number, pago: boolean) {
    return this.http.patch(`/api/pagos/cuota/${personaId}`, { pago }, { context: conMensaje(pago ? 'Cuota del mes registrada.' : 'Cuota del mes anulada.') });
  }
  marcarMes(inscripcionId: number, pago: boolean) {
    return this.http.patch(`/api/pagos/mes/${inscripcionId}`, { pago }, { context: conMensaje('Talonario actualizado.') });
  }
  nuevoMes() {
    return this.http.post('/api/pagos/nuevo-mes', {}, { context: conMensaje('Mes nuevo iniciado.') });
  }
  /** Cambiar el descuento de la inscripción (devuelve el nuevo total). */
  cambiarDescuento(inscripcionId: number, descuento: string, autorizadoPor?: string) {
    return this.http.patch<{ base: number; pct: number; total: number }>(`/api/personas/inscripciones/${inscripcionId}/descuento`, { descuento, autorizadoPor });
  }

  registrar(inscripcionId: number, datos: { monto: number; medio: string; fecha: string; archivo?: File | null }) {
    const fd = new FormData();
    fd.append('monto', String(datos.monto));
    fd.append('medio', datos.medio);
    fd.append('fecha', datos.fecha);
    if (datos.archivo) fd.append('archivo', datos.archivo);
    return this.http.post<{ vence: string }>(`/api/pagos/inscripcion/${inscripcionId}`, fd, { context: conMensaje('Pago registrado con éxito.') });
  }
  urlArchivoPago(pagoId: number) {
    return `/api/pagos/${pagoId}/archivo`;
  }

  comprobantes(estado = 'pendiente') {
    return this.http.get<ComprobanteAdmin[]>('/api/comprobantes', { params: { estado } });
  }
  aprobar(comprobanteId: number) {
    return this.http.post<{ vence: string }>(`/api/comprobantes/${comprobanteId}/aprobar`, {}, { context: conMensaje('Comprobante aprobado.') });
  }
  rechazar(comprobanteId: number, rechazo: Rechazo) {
    return this.http.post(`/api/comprobantes/${comprobanteId}/rechazar`, rechazo, { context: conMensaje('Comprobante rechazado.') });
  }
  urlComprobante(comprobanteId: number) {
    return `/api/comprobantes/${comprobanteId}/archivo`;
  }
}
