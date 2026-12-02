import { HttpClient } from '@angular/common/http';
import { conMensaje, SIN_ALERTA_ERROR } from '@core/http/contexto';
import { inject, Injectable } from '@angular/core';
import { NuevaSolicitud, Solicitud } from '@core/models';

/** Pedidos de los profes: cambio de horario o disciplina nueva. */
@Injectable({ providedIn: 'root' })
export class SolicitudesService {
  private http = inject(HttpClient);
  private url = '/api/solicitudes';

  listar() {
    return this.http.get<Solicitud[]>(this.url);
  }
  crear(datos: NuevaSolicitud) {
    return this.http.post<{ id: number }>(this.url, datos, { context: conMensaje('Solicitud enviada con éxito.') });
  }
  aprobar(id: number, forzar = false) {
    return this.http.post(`${this.url}/${id}/aprobar`, {}, { params: forzar ? { forzar: '1' } : {}, context: conMensaje('Solicitud aprobada.').set(SIN_ALERTA_ERROR, true) });
  }
  rechazar(id: number) {
    return this.http.post(`${this.url}/${id}/rechazar`, {}, { context: conMensaje('Solicitud rechazada.') });
  }
}
