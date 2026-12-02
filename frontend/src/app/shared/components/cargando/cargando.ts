import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

/** Spinner con texto para cuando una pantalla o sección está cargando datos. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-cargando',
  imports: [MatProgressSpinnerModule],
  templateUrl: './cargando.html',
  styleUrl: './cargando.css',
})
export class Cargando {
  texto = input('Cargando…');
  diametro = input(32);
}
