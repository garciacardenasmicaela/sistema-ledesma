import { ChangeDetectionStrategy, Component, DestroyRef, OnDestroy, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { Html5Qrcode } from 'html5-qrcode';
import { firstValueFrom, timeout } from 'rxjs';
import { Verificacion } from '@core/models';
import { AuthService } from '@core/services/auth.service';
import { CarnetsService } from '@core/services/carnets.service';
import { InstalarService } from '@core/services/instalar.service';
import { PadronService } from '@core/services/padron.service';
import { UiService } from '@core/services/ui.service';
import { PageHeader } from '@shared/components/page-header/page-header';
import { ResultadoCarnet } from '@shared/components/resultado-carnet/resultado-carnet';

const ACTUALIZAR_CADA_MS = 5 * 60 * 1000;
const ESPERA_MS = 4000; // con mala señal no se espera más que esto: se usa el padrón guardado

/**
 * Para la portería y los profes: abre la cámara y lee el QR.
 * Primero consulta al servidor; si no hay señal (o tarda), verifica con el padrón guardado en el celular.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-escanear',
  imports: [FormsModule, MatButtonModule, MatIconModule, MatFormFieldModule, MatInputModule, ResultadoCarnet, PageHeader],
  templateUrl: './escanear.html',
  styleUrl: './escanear.css',
})
export class Escanear implements OnDestroy {
  private carnetsSvc = inject(CarnetsService);
  private ui = inject(UiService);
  padron = inject(PadronService);
  instalar = inject(InstalarService);
  private lector?: Html5Qrcode;
  private timer?: ReturnType<typeof setInterval>;

  escaneando = signal(false);
  verificando = signal(false);
  resultado = signal<Verificacion | null>(null);
  error = signal('');
  enLinea = signal(navigator.onLine);
  /** Portería y administración guardan el padrón; los profes verifican solo en línea. */
  private rolOk = ['admin', 'control'].includes(inject(AuthService).rol() ?? '');
  usaPadron = computed(() => this.rolOk && this.padron.disponible());
  hace = computed(() => {
    const g = this.padron.info()?.generado;
    if (!g) return '';
    const min = Math.round((Date.now() - new Date(g).getTime()) / 60000);
    return min < 1 ? 'recién' : min < 60 ? `hace ${min} min` : new Date(g).toLocaleString('es-AR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  });

  private alCambiarConexion = () => {
    this.enLinea.set(navigator.onLine);
    if (navigator.onLine && this.rolOk) this.padron.actualizar();
  };

  constructor() {
    window.addEventListener('online', this.alCambiarConexion);
    window.addEventListener('offline', this.alCambiarConexion);
    if (this.rolOk) {
      this.padron.cargarInfo().then(() => this.padron.actualizar());
      this.timer = setInterval(() => this.padron.actualizar(), ACTUALIZAR_CADA_MS);
    }
    inject(DestroyRef).onDestroy(() => {
      window.removeEventListener('online', this.alCambiarConexion);
      window.removeEventListener('offline', this.alCambiarConexion);
      if (this.timer) clearInterval(this.timer);
    });
  }

  async iniciar() {
    this.resultado.set(null);
    this.error.set('');
    this.escaneando.set(true);
    await new Promise((r) => setTimeout(r)); // espera a que se muestre el recuadro
    this.lector ??= new Html5Qrcode('lector');
    try {
      await this.lector.start({ facingMode: 'environment' }, { fps: 10, qrbox: { width: 240, height: 240 } }, (t) => this.leido(t), () => {});
    } catch {
      this.escaneando.set(false);
      this.error.set('No se pudo abrir la cámara. Revisá el permiso del navegador (el sitio tiene que usar HTTPS).');
    }
  }

  async detener() {
    try { if (this.lector?.isScanning) await this.lector.stop(); } catch { /* ya estaba detenido */ }
    this.escaneando.set(false);
  }

  fechaPadron(iso: string) {
    return new Date(iso).toLocaleString('es-AR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  }

  async actualizarPadron() {
    if (await this.padron.actualizar()) this.ui.ok(`Padrón actualizado: ${this.padron.info()?.cantidad ?? 0} carnets`);
    else this.ui.error(navigator.onLine ? 'No se pudo actualizar el padrón.' : 'Sin conexión: se usa el padrón guardado.');
  }

  async instalarApp() {
    try {
      if (await this.instalar.instalar()) this.ui.ok('¡Listo! El escáner quedó instalado como app.');
    } catch {
      this.ui.error('No se pudo instalar la app.');
    }
  }

  private async leido(texto: string) {
    await this.detener();
    try { navigator.vibrate?.(80); } catch { /* sin vibración */ }
    const token = this.carnetsSvc.tokenDe(texto);
    if (!token) return this.error.set('Ese código no es un carnet de persona del Complejo Ledesma.');

    this.verificando.set(true);
    try {
      // 1) en línea, con tiempo máximo
      if (navigator.onLine) {
        try {
          this.resultado.set(await firstValueFrom(this.carnetsSvc.verificar(token).pipe(timeout(ESPERA_MS))));
          return;
        } catch {
          /* sin señal o lento: sigue con el padrón */
        }
      }
      // 2) sin conexión: padrón guardado
      const r = this.rolOk ? await this.padron.verificar(token) : null;
      if (r) this.resultado.set(r);
      else this.error.set(this.rolOk
        ? 'Sin conexión y todavía no hay un padrón guardado en este celular. Conectate una vez para descargarlo.'
        : 'Sin conexión: no se puede verificar el carnet. Probá de nuevo con señal.');
    } finally {
      this.verificando.set(false);
    }
  }

  ngOnDestroy() {
    this.detener();
  }
}
