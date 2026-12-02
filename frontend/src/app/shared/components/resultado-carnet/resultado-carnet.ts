import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { Verificacion } from '@core/models';
import { ESTADOS, dni, fecha } from '@core/utils/formato';

/** Pantalla grande verde / roja que ve la portería o el profe al escanear. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-resultado-carnet',
  imports: [MatIconModule],
  templateUrl: './resultado-carnet.html',
  styleUrl: './resultado-carnet.css',
})
export class ResultadoCarnet {
  r = input.required<Verificacion>();
  estados = ESTADOS;
  dniFmt = dni;
  f = fecha;
  tono = computed(() => (!this.r().valido || !this.r().habilitado ? 'bad' : this.r().estado === 'exento' ? 'info' : 'ok'));
  titulo = computed(() =>
    !this.r().valido ? 'CARNET NO VÁLIDO' : !this.r().habilitado ? 'NO HABILITADO' : this.r().estado === 'exento' ? 'HABILITADO · SIN CARGO' : 'HABILITADO',
  );
}
