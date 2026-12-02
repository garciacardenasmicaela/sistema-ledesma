import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { Cargando } from '@shared/components/cargando/cargando';
import { catchError, combineLatest, debounceTime, distinctUntilChanged, map, of, switchMap, tap } from 'rxjs';
import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatTabsModule } from '@angular/material/tabs';
import { PersonaResumen, Profesor } from '@core/models';
import { UiService } from '@core/services/ui.service';
import { coincide, dni, fecha } from '@core/utils/formato';
import { CarnetPersona } from '@shared/components/carnet-persona/carnet-persona';
import { CarnetProfe } from '@shared/components/carnet-profe/carnet-profe';
import { PageHeader } from '@shared/components/page-header/page-header';
import { Vacio } from '@shared/components/vacio/vacio';
import { VerCarnetDialog } from '@shared/dialogs/ver-carnet-dialog/ver-carnet-dialog';
import { ImpresionService } from '@core/services/impresion.service';
import { PersonasService } from '@core/services/personas.service';
import { ProfesoresService } from '@core/services/profesores.service';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-carnets',
  imports: [MatPaginatorModule, Cargando, FormsModule, MatButtonModule, MatIconModule, MatCheckboxModule, MatTabsModule, MatFormFieldModule, MatInputModule, PageHeader, Vacio, CarnetPersona, CarnetProfe],
  templateUrl: './carnets.html',
  styleUrl: './carnets.css',
})
export class Carnets {
  private profesoresSvc = inject(ProfesoresService);
  private personasSvc = inject(PersonasService);
  private impresion = inject(ImpresionService);
  private dialog = inject(MatDialog);
  private ui = inject(UiService);
  hoja = viewChild<ElementRef<HTMLElement>>('hoja');
  /** Habilitados de la página actual (paginado en el servidor). */
  personas = signal<PersonaResumen[]>([]);
  totalPersonas = signal(0);
  pagina = signal(1);
  porPagina = signal(50);
  cargando = signal(true);
  profes = signal<Profesor[]>([]);
  tab = signal<'usuarios' | 'profesores'>('usuarios');
  q = signal('');
  /** Seleccionados: se guardan los datos (no solo el id) para poder imprimir aunque estén en otra página. */
  selU = signal(new Map<number, PersonaResumen>());
  selP = signal(new Set<number>());
  sel = computed(() => (this.tab() === 'usuarios' ? new Set(this.selU().keys()) : this.selP()));
  dniFmt = dni;
  f = fecha;

  visiblesU = computed(() => this.personas());
  visiblesP = computed(() => this.profes().filter((p) => coincide(this.q(), p)));
  seleccionadosU = computed(() => [...this.selU().values()]);
  seleccionadosP = computed(() => this.profes().filter((p) => this.selP().has(p.id)));
  todosSel = computed(() => {
    const ids = this.tab() === 'usuarios' ? this.visiblesU().map((x) => x.id) : this.visiblesP().map((x) => x.id);
    return ids.length > 0 && ids.every((i) => this.sel().has(i));
  });

  constructor() {
    const texto$ = toObservable(this.q).pipe(map((q) => q.trim()), debounceTime(300), distinctUntilChanged());
    combineLatest([texto$, toObservable(this.pagina), toObservable(this.porPagina)])
      .pipe(
        debounceTime(0),
        tap(() => this.cargando.set(true)),
        switchMap(([q, pagina, porPagina]) =>
          this.personasSvc.buscar({ q, habilitados: true, pagina, porPagina, orden: 'apellido' }).pipe(catchError(() => of(null))),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((r) => {
        this.cargando.set(false);
        if (!r) return;
        this.personas.set(r.items);
        this.totalPersonas.set(r.total);
      });
    this.profesoresSvc.listar().subscribe({ next: (l) => this.profes.set(l.filter((p) => p.estado === 'aprobado')), error: (e) => this.ui.error(e, 'No se pudieron cargar los datos.') });
  }

  cambiarPagina(e: PageEvent) {
    this.porPagina.set(e.pageSize);
    this.pagina.set(e.pageIndex + 1);
  }

  cambiarTab(i: number) {
    this.tab.set(i === 0 ? 'usuarios' : 'profesores');
    this.selU.set(new Map());
    this.selP.set(new Set());
  }
  toggle(id: number) {
    if (this.tab() === 'usuarios') {
      const m = new Map(this.selU());
      const u = this.personas().find((x) => x.id === id);
      if (m.has(id)) m.delete(id); else if (u) m.set(id, u);
      this.selU.set(m);
    } else {
      const s = new Set(this.selP());
      if (s.has(id)) s.delete(id); else s.add(id);
      this.selP.set(s);
    }
  }
  /** Marca o desmarca todos los de la página que se está viendo. */
  selTodos(v: boolean) {
    if (this.tab() === 'usuarios') {
      const m = new Map(this.selU());
      this.visiblesU().forEach((u) => (v ? m.set(u.id, u) : m.delete(u.id)));
      this.selU.set(m);
    } else {
      const s = new Set(this.selP());
      this.visiblesP().forEach((p) => (v ? s.add(p.id) : s.delete(p.id)));
      this.selP.set(s);
    }
  }
  limpiarSeleccion() {
    this.selU.set(new Map());
    this.selP.set(new Set());
  }
  ver(d: { persona?: PersonaResumen; profe?: Profesor }) {
    this.dialog.open(VerCarnetDialog, { data: d, width: '480px' });
  }
  imprimir() {
    // más de 200 carnets en una sola hoja hacen muy pesada la ventana de impresión
    if (this.sel().size > 200) return this.ui.aviso('Imprimí de a 200 carnets como máximo por vez.');
    // se espera a que se dibujen los QR
    setTimeout(() => this.impresion.imprimir(this.hoja()?.nativeElement, 'Carnets'), 400);
  }
}
