import { Cargando } from '@shared/components/cargando/cargando';
import { ChangeDetectionStrategy, Component, ElementRef, OnInit, computed, inject, input, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { Actividad, Alumno } from '@core/models';
import { UiService } from '@core/services/ui.service';
import { dni } from '@core/utils/formato';
import { EstadoChip } from '@shared/components/estado-chip/estado-chip';
import { Listado } from '@shared/components/listado-alumnos/listado-alumnos';
import { PageHeader } from '@shared/components/page-header/page-header';
import { Vacio } from '@shared/components/vacio/vacio';
import { ImpresionService } from '@core/services/impresion.service';
import { ExportacionService } from '@core/services/exportacion.service';
import { ActividadesService } from '@core/services/actividades.service';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-profe-alumnos',
  imports: [Cargando, FormsModule, MatButtonModule, MatIconModule, MatFormFieldModule, MatInputModule, MatSelectModule, PageHeader, EstadoChip, Vacio, Listado],
  templateUrl: './alumnos.html',
  styleUrl: './alumnos.css',
})
export class ProfeAlumnos implements OnInit {
  private actividadesSvc = inject(ActividadesService);
  private exportacion = inject(ExportacionService);
  private impresion = inject(ImpresionService);
  id = input<string>('');
  private router = inject(Router);
  private ui = inject(UiService);
  impEl = viewChild<ElementRef<HTMLElement>>('imp');
  clases = signal<Actividad[]>([]);
  alumnos = signal<Alumno[]>([]);
  actual = signal<number | null>(null);
  cargando = signal(true);
  nuevoDni = '';
  dniFmt = dni;
  a = computed(() => this.clases().find((c) => c.id === this.actual()) ?? null);

  async ngOnInit() {
    try {
      const l = await firstValueFrom(this.actividadesSvc.mias());
      this.clases.set(l);
      const pedida = Number(this.id());
      this.actual.set(l.find((c) => c.id === pedida)?.id ?? l[0]?.id ?? null);
      this.cargarAlumnos();
    } catch (e) { this.ui.error(e); }
    this.cargando.set(false);
  }

  elegir(id: number) {
    this.actual.set(id);
    this.router.navigate(['/profe/alumnos', id], { replaceUrl: true });
    this.cargarAlumnos();
  }
  cargarAlumnos() {
    const id = this.actual();
    if (!id) return;
    this.actividadesSvc.alumnos(id).subscribe({ next: (r) => this.alumnos.set(r.alumnos), error: (e) => this.ui.error(e) });
  }
  async agregar() {
    const d = this.nuevoDni.replace(/\D/g, '');
    if (!/^\d{7,8}$/.test(d)) return this.ui.error('Escribí el DNI sin puntos (7 u 8 números).');
    try {
      const r = await firstValueFrom(this.actividadesSvc.agregarAlumno(this.actual()!, d));
      this.ui.ok(`${r.nombre} agregado/a a ${this.a()?.nombre}.`);
      this.nuevoDni = '';
      this.cargarAlumnos();
    } catch (e) { this.ui.error(e); }
  }
  async quitar(u: Alumno) {
    if (!(await this.ui.confirmar({ titulo: '¿Quitar de la clase?', texto: `${u.nombre} ${u.apellido} deja de figurar en ${this.a()?.nombre}.`, si: 'Quitar', peligro: true }))) return;
    this.actividadesSvc.quitarAlumno(this.actual()!, u.id).subscribe({ next: () => { this.ui.ok('Alumno quitado'); this.cargarAlumnos(); }, error: (e) => this.ui.error(e) });
  }
  descargar() {
    const a = this.a();
    if (a) this.exportacion.listadoAlumnos(a, this.alumnos());
  }
  imprimir() {
    this.impresion.imprimir(this.impEl()?.nativeElement, 'Listado de alumnos');
  }
}
