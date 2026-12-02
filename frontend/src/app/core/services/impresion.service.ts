import { inject, Injectable } from '@angular/core';
import { UiService } from './ui.service';

/** Imprime un pedazo de pantalla (carnets, listados, constancias) con los mismos estilos. */
@Injectable({ providedIn: 'root' })
export class ImpresionService {
  private ui = inject(UiService);

  imprimir(el: HTMLElement | null | undefined, titulo = 'Complejo Deportivo Ledesma') {
    if (!el) return this.ui.error('No hay nada para imprimir todavía. Esperá a que termine de cargar.');
    try {
    const w = window.open('', '_blank', 'width=900,height=700');
    if (!w) return this.ui.error('El navegador bloqueó la ventana de impresión. Permití las ventanas emergentes.');
    const estilos = Array.from(document.querySelectorAll('style, link[rel="stylesheet"]')).map((n) => n.outerHTML).join('');
    w.document.write(`<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${titulo}</title><base href="${location.origin}/">${estilos}
      <style>body{background:#fff!important;padding:16px} .no-print{display:none!important} .hoja{display:flex;flex-wrap:wrap;gap:14px}</style></head>
      <body>${el.outerHTML}</body></html>`);
    w.document.close();
    const imgs = Array.from(w.document.images);
    Promise.all(imgs.map((i) => (i.complete ? null : new Promise((r) => (i.onload = i.onerror = r))))).then(() => setTimeout(() => { w.focus(); w.print(); }, 250));
    this.ui.ok('Abriendo la ventana de impresión…');
    } catch (e) {
      console.error(e);
      this.ui.error('No se pudo preparar la impresión.');
    }
  }
}
