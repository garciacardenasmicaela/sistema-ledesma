import { ChangeDetectionStrategy, Component, computed, DestroyRef, ElementRef, inject, signal, viewChild } from '@angular/core';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatDialog } from '@angular/material/dialog';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ImpresionService } from '@core/services/impresion.service';
import { UiService } from '@core/services/ui.service';
import { CarnetPersona } from '@shared/components/carnet-persona/carnet-persona';
import { VerCarnetDialog } from '@shared/dialogs/ver-carnet-dialog/ver-carnet-dialog';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatSelectModule } from '@angular/material/select';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { EstadoPago, PersonaResumen } from '@core/models';
import { PersonasService } from '@core/services/personas.service';
import { ESTADOS, dni, fecha } from '@core/utils/formato';
import { Cargando } from '@shared/components/cargando/cargando';
import { EstadoChip } from '@shared/components/estado-chip/estado-chip';
import { PageHeader } from '@shared/components/page-header/page-header';
import { Vacio } from '@shared/components/vacio/vacio';
import { combineLatest, debounceTime, distinctUntilChanged, map, of, switchMap, tap, catchError } from 'rxjs';

/**
 * Listado de personas paginado en el servidor (aunque haya decenas de miles, solo viaja la página que se está viendo).
 * También es la pantalla de carnets: ver el carnet de cada uno o elegir varios para imprimir.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-usuarios',
  imports: [Cargando, CarnetPersona, MatCheckboxModule, MatTooltipModule, FormsModule, RouterLink, MatButtonModule, MatIconModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatPaginatorModule, EstadoChip, PageHeader, Vacio],
  templateUrl: './usuarios.html',
  styleUrl: './usuarios.css',
})
export class Usuarios {
  private personas = inject(PersonasService);
  private router = inject(Router);
  private dialog = inject(MatDialog);
  private impresion = inject(ImpresionService);
  private ui = inject(UiService);
  hoja = viewChild<ElementRef<HTMLElement>>('hoja');
  /** Carnets elegidos para imprimir (se guardan los datos para poder imprimir aunque estén en otra página). */
  sel = signal(new Map<number, PersonaResumen>());
  seleccionados = computed(() => [...this.sel().values()]);
  habilitadosPagina = computed(() => this.lista().filter((u) => u.habilitado));
  todosSel = computed(() => this.habilitadosPagina().length > 0 && this.habilitadosPagina().every((u) => this.sel().has(u.id)));

  q = signal(inject(ActivatedRoute).snapshot.queryParamMap.get('q') ?? '');
  servicio = signal('');
  estado = signal<EstadoPago | ''>('');
  pagina = signal(1);
  porPagina = signal(25);
  private recargar = signal(0);

  lista = signal<PersonaResumen[]>([]);
  total = signal(0);
  cargando = signal(true);
  error = signal(false);
  hayFiltros = computed(() => !!(this.q().trim() || this.servicio() || this.estado()));

  estados = Object.entries(ESTADOS) as [EstadoPago, { texto: string }][];
  dniFmt = dni;

  constructor() {
    // el texto espera 300 ms (para no consultar en cada tecla); los selectores y la página, al instante
    const texto$ = toObservable(this.q).pipe(map((q) => q.trim()), debounceTime(300), distinctUntilChanged());
    combineLatest([texto$, toObservable(this.servicio), toObservable(this.estado), toObservable(this.pagina), toObservable(this.porPagina), toObservable(this.recargar)])
      .pipe(
        debounceTime(0),
        tap(() => { this.cargando.set(true); this.error.set(false); }),
        // switchMap cancela la búsqueda anterior si llega una nueva (sin respuestas fuera de orden)
        switchMap(([q, servicio, estado, pagina, porPagina]) =>
          this.personas.buscar({ q, servicio, estado, pagina, porPagina }).pipe(
            catchError(() => { this.error.set(true); return of(null); }), // la alerta la muestra el interceptor
          ),
        ),
        takeUntilDestroyed(inject(DestroyRef)),
      )
      .subscribe((r) => {
        this.cargando.set(false);
        if (!r) return;
        this.lista.set(r.items);
        this.total.set(r.total);
        // si se borró gente y la página quedó vacía, vuelve a la última que tenga datos
        const ultima = Math.max(1, Math.ceil(r.total / r.porPagina));
        if (r.pagina > ultima) this.pagina.set(ultima);
      });
  }

  pagina$(e: PageEvent) {
    this.porPagina.set(e.pageSize);
    this.pagina.set(e.pageIndex + 1);
  }

  limpiar() {
    this.q.set('');
    this.servicio.set('');
    this.estado.set('');
    this.pagina.set(1);
  }

  reintentar() {
    this.recargar.update((n) => n + 1);
  }

  servicioTexto(u: PersonaResumen) {
    return [...new Set(u.inscripciones.map((i) => ({ actividad: 'Actividad', pileta: 'Pileta', colonia: 'Colonia' })[i.servicio]))].join(', ') || '—';
  }
  vence(u: PersonaResumen) {
    const e = u.estado;
    return e === 'pago' ? 'Mes en curso' : e === 'exento' ? 'Sin cargo' : e === 'nopago' || e === 'pendiente' ? '—' : fecha(u.vence);
  }
  // ---------------------------------------------------------------- carnets
  verCarnet(u: PersonaResumen) {
    this.dialog.open(VerCarnetDialog, { data: { persona: u }, width: '480px' });
  }

  toggle(u: PersonaResumen) {
    const m = new Map(this.sel());
    if (m.has(u.id)) m.delete(u.id); else m.set(u.id, u);
    this.sel.set(m);
  }

  /** Marca o desmarca los habilitados de la página que se está viendo. */
  selTodos(v: boolean) {
    const m = new Map(this.sel());
    this.habilitadosPagina().forEach((u) => (v ? m.set(u.id, u) : m.delete(u.id)));
    this.sel.set(m);
  }

  limpiarSeleccion() {
    this.sel.set(new Map());
  }

  imprimir() {
    // más de 200 carnets en una sola hoja hacen muy pesada la ventana de impresión
    if (this.sel().size > 200) return this.ui.aviso('Imprimí de a 200 carnets como máximo por vez.');
    // se espera a que se dibujen los QR
    setTimeout(() => this.impresion.imprimir(this.hoja()?.nativeElement, 'Carnets'), 400);
  }

  abrir(id: number) {
    this.router.navigate(['/admin/personas', id]);
  }
}
