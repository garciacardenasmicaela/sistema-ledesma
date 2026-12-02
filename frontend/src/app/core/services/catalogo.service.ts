import { HttpClient } from '@angular/common/http';
import { conMensaje } from '@core/http/contexto';
import { computed, inject, Injectable, signal } from '@angular/core';
import { Ajustes, Catalogo, DescuentoCat, Disciplina, Espacio, Temporada } from '@core/models';
import { firstValueFrom, tap } from 'rxjs';

/** Espacios, tarifas, temporadas y listas fijas. Se guarda en memoria para todas las pantallas. */
@Injectable({ providedIn: 'root' })
export class CatalogoService {
  private http = inject(HttpClient);
  readonly catalogo = signal<Catalogo | null>(null);
  /** Para elegir en altas, clases y reservas: solo los espacios que siguen en uso. */
  readonly espaciosActivos = computed(() => (this.catalogo()?.espacios ?? []).filter((e) => e.activo !== false));

  async cargar(forzar = false) {
    if (this.catalogo() && !forzar) return this.catalogo()!;
    const c = await firstValueFrom(this.http.get<Catalogo>('/api/catalogo'));
    this.catalogo.set(c);
    return c;
  }

  guardarTarifas(tarifas: { codigo: string; pesos: number }[]) {
    return this.http.put<Catalogo>('/api/catalogo/tarifas', { tarifas }, { context: conMensaje('Tarifas guardadas con éxito.') }).pipe(tap((c) => this.catalogo.set(c)));
  }

  guardarDescuento(codigo: string | null, d: { nombre: string; pct: number; requisito: string }) {
    const ctx = { context: conMensaje(codigo ? 'Descuento actualizado.' : 'Descuento agregado.') };
    return codigo ? this.http.put<DescuentoCat>(`/api/catalogo/descuentos/${codigo}`, d, ctx) : this.http.post<DescuentoCat>('/api/catalogo/descuentos', d, ctx);
  }

  borrarDescuento(codigo: string) {
    return this.http.delete(`/api/catalogo/descuentos/${codigo}`, { context: conMensaje('Descuento borrado.') });
  }

  disciplinas() {
    return this.http.get<Disciplina[]>('/api/catalogo/disciplinas');
  }

  crearDisciplina(nombre: string) {
    return this.http.post<Disciplina>('/api/catalogo/disciplinas', { nombre }, { context: conMensaje('Disciplina agregada.') });
  }

  editarDisciplina(id: number, cambios: { nombre?: string; activa?: boolean }) {
    return this.http.patch(`/api/catalogo/disciplinas/${id}`, cambios, { context: conMensaje('Disciplina actualizada.') });
  }

  actualizarTemporada(tipo: Temporada['tipo'], cambios: Partial<Temporada>) {
    return this.http.patch<Temporada>(`/api/catalogo/temporadas/${tipo}`, cambios, { context: conMensaje('Temporada actualizada con éxito.') });
  }

  crearEspacio(nombre: string) {
    return this.http.post<Espacio>('/api/catalogo/espacios', { nombre }, { context: conMensaje('Espacio agregado con éxito.') });
  }

  editarEspacio(id: number, cambios: Partial<Espacio>) {
    return this.http.patch<Espacio>(`/api/catalogo/espacios/${id}`, cambios, { context: conMensaje('Espacio actualizado con éxito.') });
  }

  guardarAjustes(a: Partial<Ajustes>) {
    return this.http.put<Ajustes>('/api/catalogo/ajustes', a, { context: conMensaje('Datos del complejo guardados con éxito.') });
  }

  plan(codigo: string | null | undefined) {
    return this.catalogo()?.planes.find((p) => p.codigo === codigo)?.nombre ?? '';
  }
}
