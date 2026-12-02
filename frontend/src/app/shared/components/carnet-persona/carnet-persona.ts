import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { EstadoPago, Servicio } from '@core/models';
import { dni, fecha } from '@core/utils/formato';
import { Carnet } from '@shared/components/carnet/carnet';

/** Arma el carnet de una persona a partir de su estado. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-carnet-persona',
  imports: [Carnet],
  templateUrl: './carnet-persona.html',
  styleUrl: './carnet-persona.css',
})
export class CarnetPersona {
  id = input.required<number>();
  apellido = input.required<string>();
  nombre = input.required<string>();
  dni = input.required<string>();
  servicio = input<Servicio | null>(null);
  detalle = input('');
  token = input<string | null>(null);
  estado = input.required<EstadoPago>();
  habilitado = input(false);
  vence = input<string | null>(null);

  tipo = computed(() => (this.servicio() === 'colonia' ? 'Colonia' : this.servicio() === 'pileta' ? 'Pileta' : 'Actividades'));
  leyenda = computed(() => {
    const e = this.estado();
    if (this.habilitado()) {
      return e === 'exento' ? 'Habilitado · sin cargo' : e === 'pago' ? 'Habilitado · cuota del mes' : `Habilitado hasta ${fecha(this.vence())}`;
    }
    return e === 'pendiente' ? 'Pago pendiente' : e === 'nopago' ? 'Inhabilitado · falta la cuota del mes' : 'Inhabilitado · pago vencido';
  });
}
