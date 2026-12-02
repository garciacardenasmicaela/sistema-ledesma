import { computed, Injectable, signal } from '@angular/core';

/** Cuenta los pedidos en curso para mostrar el spinner global. */
@Injectable({ providedIn: 'root' })
export class CargaService {
  private activos = signal(0);
  private mostrar = signal(false);
  private timer: ReturnType<typeof setTimeout> | null = null;

  /** true mientras haya algún pedido en curso. */
  readonly ocupado = computed(() => this.activos() > 0);
  /** true si la carga demora (evita parpadeos en pedidos rápidos). */
  readonly visible = computed(() => this.mostrar() && this.ocupado());

  empezar() {
    this.activos.update((n) => n + 1);
    if (!this.timer && !this.mostrar()) this.timer = setTimeout(() => { this.timer = null; if (this.ocupado()) this.mostrar.set(true); }, 250);
  }

  terminar() {
    this.activos.update((n) => Math.max(0, n - 1));
    if (!this.ocupado()) {
      if (this.timer) { clearTimeout(this.timer); this.timer = null; }
      this.mostrar.set(false);
    }
  }
}
