import { ChangeDetectionStrategy, Component, model } from '@angular/core';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { DIAS, DIA_TEXTO } from '@core/utils/formato';

/** Elegir días de la semana */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-dias',
  imports: [MatButtonToggleModule],
  templateUrl: './dias-picker.html',
  styleUrl: './dias-picker.css',
})
export class DiasPicker {
  dias = model<string[]>([]);
  todos = DIAS;
  texto = DIA_TEXTO;
  ordenar = (v: string[]) => DIAS.filter((d) => v.includes(d));
}
