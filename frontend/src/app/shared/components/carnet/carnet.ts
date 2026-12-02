import { ChangeDetectionStrategy, Component, computed, effect, input, signal } from '@angular/core';
import QRCode from 'qrcode';
import { dni, iniciales } from '@core/utils/formato';

/**
 * Carnet del complejo. Para personas el QR lleva el link /c/<token> (nunca el DNI):
 * al escanearlo con cualquier celular se ve si está habilitado.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-carnet',
  templateUrl: './carnet.html',
  styleUrl: './carnet.css',
})
export class Carnet {
  tipo = input('Actividades');
  nombre = input.required<string>();
  dniNum = input.required<string>();
  etiqueta = input('Plan');
  detalle = input('');
  /** Persona: token del carnet. Si no hay token, se usa qrTexto. */
  token = input<string | null>(null);
  qrTexto = input<string | null>(null);
  foto = input<string | null>(null);
  numero = input('');
  habilitado = input(true);
  leyenda = input('');

  qr = signal('');
  dniFmt = dni;
  ini = computed(() => iniciales(this.nombre().replace(',', ' ')));

  constructor() {
    effect(() => {
      const t = this.token();
      const texto = t ? `${location.origin}/c/${t}` : this.qrTexto();
      if (!texto) return this.qr.set('');
      QRCode.toDataURL(texto, { margin: 1, width: 240, color: { dark: '#0A2A6B', light: '#ffffff' } }).then((url) => this.qr.set(url));
    });
  }
}
