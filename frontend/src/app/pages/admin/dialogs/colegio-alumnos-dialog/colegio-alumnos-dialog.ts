import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { ColegioDetalle } from '@core/models';
import { dni, fecha, pesos } from '@core/utils/formato';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-colegio-alumnos',
  imports: [MatDialogModule, MatButtonModule],
  templateUrl: './colegio-alumnos-dialog.html',
  styleUrl: './colegio-alumnos-dialog.css',
})
export class ColegioAlumnosDialog {
  d = inject<ColegioDetalle>(MAT_DIALOG_DATA);
  dniFmt = dni;
  f = fecha;
  p = pesos;
}
