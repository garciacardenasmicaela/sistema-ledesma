import { inject, Injectable } from '@angular/core';
import { CatalogoService } from './catalogo.service';
import { UiService } from './ui.service';

const PLANTILLA = 'Hola {nombre}! Te escribimos del Complejo Deportivo Ledesma: tu pago de {servicio} vence el {vence}. Podés subir el comprobante desde tu cuenta. ¡Gracias!';

/** Abre WhatsApp con el mensaje armado (números de Tucumán: 381…). */
@Injectable({ providedIn: 'root' })
export class WhatsappService {
  private ui = inject(UiService);
  private catalogo = inject(CatalogoService);

  /** Aviso de vencimiento con el mensaje que el complejo configuró (Configuración → Datos del complejo). */
  avisoVencimiento(telefono: string | null | undefined, nombre: string, servicio: string, vence: string) {
    const plantilla = this.catalogo.catalogo()?.ajustes?.mensajeVencimiento?.trim() || PLANTILLA;
    this.enviar(telefono, plantilla.replace(/\{nombre\}/g, nombre).replace(/\{servicio\}/g, servicio).replace(/\{vence\}/g, vence));
  }

  enviar(telefono: string | null | undefined, texto: string) {
    try {
      let n = String(telefono ?? '').replace(/\D/g, '');
      if (n.length < 8) return this.ui.error('Esta persona no tiene un teléfono válido cargado.');
      if (n.startsWith('0')) n = n.slice(1);
      if (!n.startsWith('54')) n = '549' + n;
      window.open(`https://wa.me/${n}?text=${encodeURIComponent(texto)}`, '_blank', 'noopener');
      this.ui.ok('Abriendo WhatsApp…');
    } catch (e) {
      console.error(e);
      this.ui.error('No se pudo abrir WhatsApp.');
    }
  }
}
