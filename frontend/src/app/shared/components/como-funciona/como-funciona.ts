import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter, map, startWith } from 'rxjs';
import { pasosDe } from '../page-header/ayuda';

/** "¿Cómo funciona?": paso a paso al pie de cada pantalla (va en el layout, una sola vez). */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-como-funciona',
  template: `
    @if (pasos(); as l) {
      <section class="cf" aria-label="Cómo funciona esta pantalla">
        <h3>¿Cómo funciona?</h3>
        <ol class="howto" [style.--n]="l.length">
          @for (p of l; track p.t; let i = $index) { <li><b>{{ i + 1 }} · {{ p.t }}</b>{{ p.d }}</li> }
        </ol>
      </section>
    }
  `,
  styles: `
    .cf { margin-top: 28px; }
    h3 { text-align: left; display: block; margin: 0 0 10px; font-size: .78rem; text-transform: uppercase; letter-spacing: .06em; color: var(--muted); }
    .howto { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(var(--n, 4), 1fr); gap: 12px; }
    .howto li { background: #fff; border: 1px dashed #C9D4E8; border-radius: 14px; padding: 14px; font-size: .86rem; color: var(--muted); }
    .howto b { display: block; color: var(--ink); margin-bottom: 4px; }
    @media (max-width: 900px) { .howto { grid-template-columns: 1fr 1fr; } }
    @media (max-width: 520px) { .howto { grid-template-columns: 1fr; } }
    @media print { :host { display: none; } }
  `,
})
export class ComoFunciona {
  private router = inject(Router);
  pasos = toSignal(
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd), startWith(null), map(() => pasosDe(this.router.url))),
    { initialValue: pasosDe(this.router.url) },
  );
}
