import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Actividad, Alumno } from '@core/models';
import { dni, fecha, hoyISO } from '@core/utils/formato';
import { EstadoChip } from '@shared/components/estado-chip/estado-chip';
import { Vacio } from '@shared/components/vacio/vacio';

/** Tabla imprimible del listado */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-listado',
  imports: [EstadoChip, Vacio],
  templateUrl: './listado-alumnos.html',
  styleUrl: './listado-alumnos.css',
})
export class Listado {
  a = input.required<Actividad>();
  alumnos = input.required<Alumno[]>();
  dniFmt = dni;
  hoy = fecha(hoyISO());
}
