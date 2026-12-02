import { HttpClient } from '@angular/common/http';
import { conMensaje } from '@core/http/contexto';
import { inject, Injectable } from '@angular/core';
import { Actividad, Alumno, NuevaActividad, Semana } from '@core/models';

@Injectable({ providedIn: 'root' })
export class ActividadesService {
  private http = inject(HttpClient);
  private url = '/api/actividades';

  listar() {
    return this.http.get<Actividad[]>(this.url);
  }
  /** Las clases del profe que inició sesión */
  mias() {
    return this.http.get<Actividad[]>(`${this.url}/mias`);
  }
  crear(datos: NuevaActividad) {
    return this.http.post<Actividad>(this.url, datos, { context: conMensaje('Actividad creada con éxito.') });
  }
  editar(id: number, datos: NuevaActividad) {
    return this.http.put<Actividad>(`${this.url}/${id}`, datos, { context: conMensaje('Actividad actualizada con éxito.') });
  }
  eliminar(id: number) {
    return this.http.delete(`${this.url}/${id}`, { context: conMensaje('Actividad eliminada.') });
  }
  alumnos(id: number) {
    return this.http.get<{ actividad: Actividad; alumnos: Alumno[] }>(`${this.url}/${id}/alumnos`);
  }
  agregarAlumno(id: number, dni: string) {
    return this.http.post<{ nombre: string }>(`${this.url}/${id}/alumnos`, { dni }, { context: conMensaje('Alumno agregado a la actividad.') });
  }
  quitarAlumno(id: number, personaId: number) {
    return this.http.delete(`${this.url}/${id}/alumnos/${personaId}`, { context: conMensaje('Alumno quitado de la actividad.') });
  }
  /** Semana de lunes a sábado con clases y alquileres */
  calendario(desde: string) {
    return this.http.get<Semana>('/api/calendario', { params: { desde } });
  }
}
