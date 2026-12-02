import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatTabsModule } from '@angular/material/tabs';
import { Actividad } from '@core/models';
import { UiService } from '@core/services/ui.service';
import { ActividadDialog } from '@pages/admin/dialogs/actividad-dialog/actividad-dialog';
import { AlumnosDialog } from '@pages/admin/dialogs/alumnos-dialog/alumnos-dialog';
import { PageHeader } from '@shared/components/page-header/page-header';
import { Vacio } from '@shared/components/vacio/vacio';
import { ActividadesService } from '@core/services/actividades.service';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-actividades',
  imports: [MatButtonModule, MatIconModule, MatTabsModule, PageHeader, Vacio],
  templateUrl: './actividades.html',
  styleUrl: './actividades.css',
})
export class Actividades {
  private actividadesSvc = inject(ActividadesService);
  private dialog = inject(MatDialog);
  private ui = inject(UiService);
  todas = signal<Actividad[]>([]);
  tab = signal(0);

  lista = computed(() => {
    const t = this.tab();
    return this.todas().filter((a) => t === 0 || (t === 1 ? a.tipo === 'interna' : a.tipo === 'externa'));
  });
  cuenta = (t: string) => this.todas().filter((a) => a.tipo === t).length;
  pct = (a: Actividad) => Math.min(100, Math.round((a.inscriptos / Math.max(1, a.cupo)) * 100));

  constructor() {
    this.cargar();
  }
  cargar() {
    this.actividadesSvc.listar().subscribe({ next: (l) => this.todas.set(l), error: (e) => this.ui.error(e) });
  }
  editar(a: Actividad | null) {
    this.dialog.open(ActividadDialog, { data: a, width: '640px' }).afterClosed().subscribe((msg?: string) => {
      if (msg) { this.ui.ok(msg); this.cargar(); }
    });
  }
  alumnos(a: Actividad) {
    this.dialog.open(AlumnosDialog, { data: a, width: '760px' });
  }
}
