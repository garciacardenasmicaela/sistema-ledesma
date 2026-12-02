import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export interface BarraItem {
  id: number | string;
  nombre: string;
  valor: number;
  maximo: number;
}

/** Lista de barras de ocupación: "Natación ████░░ 9/30" */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-barras-ocupacion',
  templateUrl: './barras-ocupacion.html',
  styleUrl: './barras-ocupacion.css',
})
export class BarrasOcupacion {
  items = input.required<BarraItem[]>();
  pct = (i: BarraItem) => Math.min(100, Math.round((i.valor / Math.max(1, i.maximo)) * 100));
}
