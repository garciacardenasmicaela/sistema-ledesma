import { BreakpointObserver } from '@angular/cdk/layout';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatSelectModule } from '@angular/material/select';
import { Router } from '@angular/router';
import { firstValueFrom, map } from 'rxjs';
import { Actividad, Evento, Semana } from '@core/models';
import { CatalogoService } from '@core/services/catalogo.service';
import { UiService } from '@core/services/ui.service';
import { DIA_TEXTO, fecha, fechaCorta, hoyISO, sumarDias, toMin } from '@core/utils/formato';
import { ActividadDialog } from '@pages/admin/dialogs/actividad-dialog/actividad-dialog';
import { AlumnosDialog } from '@pages/admin/dialogs/alumnos-dialog/alumnos-dialog';
import { PageHeader } from '@shared/components/page-header/page-header';
import { ActividadesService } from '@core/services/actividades.service';

const H0 = 8, H1 = 23, PX = 48;

interface EvPos extends Evento { lane: number; n: number }

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-calendario',
  imports: [FormsModule, MatButtonModule, MatIconModule, MatFormFieldModule, MatSelectModule, PageHeader],
  templateUrl: './calendario.html',
  styleUrl: './calendario.css',
})
export class Calendario {
  private actividadesSvc = inject(ActividadesService);
  private dialog = inject(MatDialog);
  private router = inject(Router);
  private ui = inject(UiService);
  catalogo = inject(CatalogoService);
  sem = signal<Semana | null>(null);
  espacio = signal(0);
  hoy = hoyISO();
  desde = this.hoy;
  movil = toSignal(inject(BreakpointObserver).observe('(max-width: 900px)').pipe(map((r) => r.matches)), { initialValue: false });
  H0 = H0;
  PX = PX;
  alto = (H1 - H0) * PX;
  horas = Array.from({ length: H1 - H0 }, (_, i) => H0 + i);
  txt = DIA_TEXTO;
  f = fecha;
  fc = fechaCorta;

  /** Reparte los eventos que se superponen en carriles. */
  dias = computed(() =>
    (this.sem()?.dias ?? []).map((d) => {
      const L: EvPos[] = d.eventos.filter((e) => !this.espacio() || e.espacioId === this.espacio()).map((e) => ({ ...e, lane: 0, n: 1 }));
      let grupo: EvPos[] = [];
      let fin = 0;
      const cerrar = () => {
        const carriles: number[] = [];
        grupo.forEach((e) => {
          let i = carriles.findIndex((t) => t <= toMin(e.desde));
          if (i < 0) { i = carriles.length; carriles.push(0); }
          carriles[i] = toMin(e.hasta);
          e.lane = i;
        });
        grupo.forEach((e) => (e.n = carriles.length));
        grupo = [];
      };
      L.forEach((e) => {
        if (grupo.length && toMin(e.desde) >= fin) cerrar();
        grupo.push(e);
        fin = Math.max(fin, toMin(e.hasta));
      });
      cerrar();
      return { ...d, ev: L };
    }),
  );

  constructor() {
    this.catalogo.cargar().catch(() => { /* la alerta la muestra el interceptor */ });
    this.ir(this.hoy);
  }

  ir(desde: string) {
    this.desde = desde;
    this.actividadesSvc.calendario(desde).subscribe({ next: (s) => this.sem.set(s), error: (e) => this.ui.error(e) });
  }
  mover(n: number) {
    this.ir(sumarDias(this.sem()?.lunes ?? this.desde, n));
  }
  idx(espacioId: number) {
    return Math.max(0, (this.catalogo.catalogo()?.espacios ?? []).findIndex((e) => e.id === espacioId));
  }
  top(e: Evento) {
    return ((toMin(e.desde) - H0 * 60) / 60) * PX + 1;
  }
  largo(e: Evento) {
    return Math.max(20, ((toMin(e.hasta) - toMin(e.desde)) / 60) * PX - 3);
  }

  async abrir(e: Evento) {
    try {
    if (e.tipo === 'alquiler') {
      if (await this.ui.confirmar({ titulo: `Alquiler · ${e.espacio}`, texto: `${e.sub} · ${e.desde} a ${e.hasta}.`, si: 'Ver alquileres', no: 'Cerrar' })) this.router.navigateByUrl('/admin/alquileres');
      return;
    }
    const lista = await firstValueFrom(this.actividadesSvc.listar());
    const a = lista.find((x) => x.id === e.id);
    if (!a) return;
    const editar = await this.ui.opcion({ titulo: a.nombre, texto: `${a.horario} · ${a.espacio} · Prof. ${a.profesor ?? '—'} · ${a.inscriptos}/${a.cupo} inscriptos.`, si: 'Editar', no: 'Ver alumnos' });
    if (editar === null) return;
    if (editar) this.dialog.open(ActividadDialog, { data: a, width: '640px' }).afterClosed().subscribe((m?: string) => { if (m) { this.ui.ok(m); this.ir(this.desde); } });
    else this.dialog.open(AlumnosDialog, { data: a, width: '760px' });
    } catch (err) {
      this.ui.error(err, 'No se pudo abrir la actividad.');
    }
  }

  nueva() {
    this.dialog.open(ActividadDialog, { data: null, width: '640px' }).afterClosed().subscribe((m?: string) => { if (m) { this.ui.ok(m); this.ir(this.desde); } });
  }
}
