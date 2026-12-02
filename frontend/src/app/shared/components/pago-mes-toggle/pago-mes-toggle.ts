import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatIconModule } from '@angular/material/icon';

/** ¿Pagó el mes? (cuota básica mensual) */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-pago-mes',
  imports: [MatButtonToggleModule, MatIconModule],
  templateUrl: './pago-mes-toggle.html',
  styleUrl: './pago-mes-toggle.css',
})
export class PagoMesToggle {
  pago = input.required<boolean>();
  /** Se dispara con el valor elegido */
  cambio = output<boolean>();
}
