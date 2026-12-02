import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Tono } from '@core/models';

/** Chip de color con texto libre */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-chip',
  templateUrl: './chip.html',
  styleUrl: './chip.css',
})
export class Chip {
  tono = input<Tono>('gray');
}
