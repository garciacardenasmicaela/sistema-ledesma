import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * Tarjeta blanca con título (la .card del diseño).
 * Botones a la derecha del título: <div acciones>…</div>
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-card',
  templateUrl: './card.html',
  styleUrl: './card.css',
})
export class Card {
  titulo = input('');
  sub = input('');
  /** Sin relleno interno (para tablas que ocupan toda la tarjeta) */
  plano = input(false);
}
