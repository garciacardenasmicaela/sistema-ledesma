import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { EstadoPago } from '@core/models';
import { ESTADOS } from '@core/utils/formato';
import { Chip } from '@shared/components/chip/chip';

/** Chip del estado de pago */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-estado',
  templateUrl: './estado-chip.html',
  styleUrl: './estado-chip.css',
})
export class EstadoChip {
  estado = input.required<EstadoPago>();
  estados = ESTADOS;
}
