import { ImpresionService } from '@core/services/impresion.service';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { Actividad, Alumno, Profesor } from '@core/models';
import { UiService } from '@core/services/ui.service';
import { ESTADOS, dni } from '@core/utils/formato';
import { Listado } from '@shared/components/listado-alumnos/listado-alumnos';
import { ExportacionService } from '@core/services/exportacion.service';
import { ActividadesService } from '@core/services/actividades.service';

/** Listado de alumnos de una actividad (para el admin y el profe) */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-alumnos-dialog',
  imports: [MatDialogModule, MatButtonModule, MatIconModule, Listado],
  templateUrl: './alumnos-dialog.html',
  styleUrl: './alumnos-dialog.css',
})
export class AlumnosDialog {
  impresion = inject(ImpresionService);
  private actividadesSvc = inject(ActividadesService);
  private exportacion = inject(ExportacionService);
  a = inject<Actividad>(MAT_DIALOG_DATA);
  ui = inject(UiService);
  alumnos = signal<Alumno[]>([]);
  constructor() {
    this.actividadesSvc.alumnos(this.a.id).subscribe({ next: (r) => this.alumnos.set(r.alumnos), error: (e) => this.ui.error(e) });
  }
  csv() {
    this.exportacion.listadoAlumnos(this.a, this.alumnos());
  }
}
