import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { Tono } from '@core/models';

/** Tarjeta de número grande (inicio y reportes) */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-kpi',
  imports: [MatIconModule, RouterLink],
  templateUrl: './kpi-card.html',
  styleUrl: './kpi-card.css',
})
export class KpiCard {
  titulo = input.required<string>();
  valor = input.required<number | string>();
  sub = input('');
  icono = input('info');
  tono = input<Tono>('info');
  link = input<string | null>(null);
}
