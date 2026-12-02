import { Injectable, signal } from '@angular/core';

interface EventoInstalar extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/** Botón "Instalar app": guarda el aviso del navegador (Chrome / Android) para usarlo cuando la persona quiera. */
@Injectable({ providedIn: 'root' })
export class InstalarService {
  private evento: EventoInstalar | null = null;
  readonly sePuede = signal(false);
  readonly instalada = signal(this.esStandalone());
  /** iPhone / iPad: no tienen el aviso; se instala desde Compartir → "Agregar a inicio". */
  readonly esIos = /iphone|ipad|ipod/i.test(navigator.userAgent);

  constructor() {
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      this.evento = e as EventoInstalar;
      this.sePuede.set(true);
    });
    window.addEventListener('appinstalled', () => {
      this.instalada.set(true);
      this.sePuede.set(false);
    });
  }

  async instalar() {
    if (!this.evento) return false;
    await this.evento.prompt();
    const r = await this.evento.userChoice;
    this.evento = null;
    this.sePuede.set(false);
    return r.outcome === 'accepted';
  }

  private esStandalone() {
    return window.matchMedia?.('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
  }
}
