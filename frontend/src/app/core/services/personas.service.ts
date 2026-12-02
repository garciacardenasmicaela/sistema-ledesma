import { HttpClient, HttpContext } from '@angular/common/http';
import { conMensaje, silencioso, SIN_SPINNER } from '@core/http/contexto';
import { inject, Injectable } from '@angular/core';
import { AltaRespuesta, Credenciales, DatosContacto, FiltroPersonas, NuevaPersona, Pagina, PersonaDetalle, PersonaExistente, PersonaResumen } from '@core/models';
import { archivoForm } from '@core/utils/formato';

@Injectable({ providedIn: 'root' })
export class PersonasService {
  private http = inject(HttpClient);
  private url = '/api/personas';

  /** Lista completa (filtrada en el servidor). Para exportar o imprimir. */
  listar(filtro: Omit<FiltroPersonas, 'pagina' | 'porPagina'> = {}) {
    return this.http.get<PersonaResumen[]>(this.url, { params: this.params(filtro) });
  }

  /** Listado completo en CSV, generado por el servidor (no carga a todas las personas en el navegador). */
  exportarCsv(filtro: Omit<FiltroPersonas, 'pagina' | 'porPagina'> = {}) {
    return this.http.get(`${this.url}/exportar.csv`, { params: this.params(filtro), responseType: 'blob' });
  }

  /** Una página del listado: el servidor filtra, cuenta y pagina. */
  buscar(filtro: FiltroPersonas) {
    // sin el spinner de pantalla completa: la tabla muestra su propio indicador y no corta lo que se está escribiendo
    return this.http.get<Pagina<PersonaResumen>>(this.url, {
      params: this.params({ pagina: 1, porPagina: 25, ...filtro }),
      context: new HttpContext().set(SIN_SPINNER, true),
    });
  }

  private params(f: FiltroPersonas): Record<string, string> {
    const p: Record<string, string> = {};
    for (const [k, v] of Object.entries(f)) if (v !== undefined && v !== null && v !== '' && v !== false) p[k] = String(v);
    return p;
  }
  porDni(dni: string) {
    return this.http.get<PersonaExistente | { existe: false }>(`${this.url}/dni/${dni}`, { context: silencioso().set(SIN_SPINNER, true) });
  }
  detalle(id: number | string) {
    return this.http.get<PersonaDetalle>(`${this.url}/${id}`);
  }
  /** Agregar un servicio a alguien que ya está en el sistema. */
  agregarServicio(personaId: number, datos: Partial<NuevaPersona>) {
    return this.http.post<AltaRespuesta>(`${this.url}/${personaId}/inscripciones`, datos, { context: conMensaje('Servicio agregado con éxito.') });
  }
  crear(datos: NuevaPersona) {
    return this.http.post<AltaRespuesta>(this.url, datos, { context: conMensaje('Inscripción creada con éxito.') });
  }
  /** Autorizar (o no) por el director: si está autorizada no paga nada. */
  autorizarDirector(id: number, autorizada: boolean) {
    return this.http.patch<PersonaDetalle>(`${this.url}/${id}`, { autorizadaDirector: autorizada }, {
      context: conMensaje(autorizada ? 'Autorizada por el director: ya no paga.' : 'Se quitó la autorización: vuelve a pagar.'),
    });
  }
  actualizar(id: number, datos: Partial<DatosContacto>) {
    return this.http.patch<PersonaDetalle>(`${this.url}/${id}`, datos, { context: conMensaje('Datos actualizados con éxito.') });
  }
  nuevaClave(id: number) {
    return this.http.post<Credenciales>(`${this.url}/${id}/nueva-clave`, {}, { context: conMensaje('Clave temporal generada.') });
  }
  regenerarCarnet(id: number) {
    return this.http.post<{ token: string }>(`${this.url}/${id}/regenerar-carnet`, {}, { context: conMensaje('Carnet nuevo generado.') });
  }
  subirCertificado(id: number, archivo: File) {
    return this.http.post(`${this.url}/${id}/certificado`, archivoForm(archivo), { context: conMensaje('Certificado subido con éxito.') });
  }
  subirDescuento(inscripcionId: number, archivo: File) {
    return this.http.post(`${this.url}/inscripciones/${inscripcionId}/descuento`, archivoForm(archivo), { context: conMensaje('Comprobante de descuento subido.') });
  }
  urlCertificado(id: number) {
    return `${this.url}/${id}/certificado`;
  }
  urlDescuento(inscripcionId: number) {
    return `${this.url}/inscripciones/${inscripcionId}/descuento`;
  }
}
