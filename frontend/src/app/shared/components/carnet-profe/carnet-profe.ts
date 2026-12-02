import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Profesor } from '@core/models';
import { Carnet } from '@shared/components/carnet/carnet';

/** Carnet de profesor */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-carnet-profe',
  imports: [Carnet],
  templateUrl: './carnet-profe.html',
  styleUrl: './carnet-profe.css',
})
export class CarnetProfe {
  p = input.required<Profesor>();
}
