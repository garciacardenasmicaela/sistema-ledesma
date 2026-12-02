import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { Reporte, Temporada } from '@core/models';
import { CatalogoService } from '@core/services/catalogo.service';
import { UiService } from '@core/services/ui.service';
import { fecha, hoyISO, pesos } from '@core/utils/formato';
import { PageHeader } from '@shared/components/page-header/page-header';
import { ReportesService } from '@core/services/reportes.service';

type Tipo = 'pileta' | 'colonia';
/** Días entre dos fechas ISO (a − b). */
const dias = (a: string, b: string) => Math.round((Date.parse(a) - Date.parse(b)) / 864e5);
interface Borrador { inicio: string; fin: string; cupo: number | null }

/** Temporadas de verano: fechas, cupo y si la inscripción está abierta. (Se inscribe desde "Nueva inscripción".) */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-temporadas',
  imports: [FormsModule, RouterLink, MatButtonModule, MatIconModule, MatFormFieldModule, MatInputModule, MatSlideToggleModule, PageHeader],
  templateUrl: './temporadas.html',
  styleUrl: './temporadas.css',
})
export class Temporadas {
  private reportesSvc = inject(ReportesService);
  private ui = inject(UiService);
  private catalogo = inject(CatalogoService);
  cat = this.catalogo.catalogo;
  s = signal<Reporte | null>(null);
  p = pesos;
  f = fecha;
  /** Lo que se está editando (se guarda con el botón, no al tocar cada campo). */
  borrador = signal<Partial<Record<Tipo, Borrador>>>({});
  guardando = signal<Tipo | null>(null);

  temporadas = computed(() => {
    const c = this.cat();
    return [c?.temporadas.pileta, c?.temporadas.colonia].filter((t): t is Temporada => !!t);
  });
  tarifasPileta = computed(() => (this.cat()?.tarifas ?? []).filter((t) => ['pm', 'pt', 'f2m', 'f4m', 'f2t', 'f4t'].includes(t.codigo)));
  tarifasColonia = computed(() => (this.cat()?.tarifas ?? []).filter((t) => t.codigo === 'col1' || t.codigo === 'colh'));
  cuotaBasica = computed(() => this.cat()?.precios?.['act'] ?? 0);

  constructor() {
    this.catalogo.cargar(true).catch(() => { /* la alerta la muestra el interceptor */ });
    this.reportesSvc.reportes().subscribe({ next: (r) => this.s.set(r), error: (e) => this.ui.error(e, 'No se pudieron cargar los datos.') });
  }

  /** Valores que se muestran en los campos (lo editado o lo guardado). */
  valor(t: Temporada): Borrador {
    return this.borrador()[t.tipo] ?? { inicio: t.inicio.slice(0, 10), fin: t.fin.slice(0, 10), cupo: t.cupo };
  }

  cambiar(t: Temporada, campo: keyof Borrador, v: string) {
    const actual = this.valor(t);
    this.borrador.update((b) => ({ ...b, [t.tipo]: { ...actual, [campo]: campo === 'cupo' ? Number(v) || null : v } }));
  }

  hayCambios(t: Temporada) {
    const b = this.borrador()[t.tipo];
    return !!b && (b.inicio !== t.inicio.slice(0, 10) || b.fin !== t.fin.slice(0, 10) || (t.tipo === 'colonia' && b.cupo !== t.cupo));
  }

  descartar(t: Temporada) {
    this.borrador.update((b) => ({ ...b, [t.tipo]: undefined }));
  }

  /** "En curso · faltan 40 días", "Empieza en 12 días", "Terminó". */
  momento(t: Temporada) {
    const hoy = hoyISO();
    const v = this.valor(t);
    const dur = dias(v.fin, v.inicio) + 1;
    if (hoy < v.inicio) return { tono: 'info', icono: 'event', texto: `Empieza en ${dias(v.inicio, hoy)} días · dura ${dur} días` };
    if (hoy <= v.fin) return { tono: 'ok', icono: 'play_circle', texto: `En curso · faltan ${dias(v.fin, hoy)} días` };
    return { tono: 'muted', icono: 'history', texto: 'Terminó · cargá las fechas de la próxima temporada' };
  }

  pct(t: Temporada) {
    return Math.min(100, Math.round(((t.ocupados ?? 0) / Math.max(1, t.cupo ?? 1)) * 100));
  }

  async guardarFechas(t: Temporada) {
    const b = this.valor(t);
    if (!b.inicio || !b.fin) return this.ui.aviso('Completá las dos fechas.');
    if (b.fin < b.inicio) return this.ui.aviso('La fecha de fin tiene que ser después del inicio.');
    if (t.tipo === 'colonia' && !(Number(b.cupo) > 0)) return this.ui.aviso('El cupo tiene que ser de al menos 1 chico.');
    const nueva = b.inicio !== t.inicio.slice(0, 10) && t.fin.slice(0, 10) < hoyISO();
    if (nueva && !(await this.ui.confirmar({
      titulo: '¿Empezar una temporada nueva?',
      texto: 'La temporada anterior ya terminó: se guarda su historial y sus inscripciones se dan de baja. La nueva queda abierta para inscribir.',
      si: 'Sí, empezar',
    }))) return;
    this.guardando.set(t.tipo);
    try {
      await firstValueFrom(this.catalogo.actualizarTemporada(t.tipo, { inicio: b.inicio, fin: b.fin, ...(t.tipo === 'colonia' ? { cupo: Number(b.cupo) } : {}) }));
      this.descartar(t);
      await this.catalogo.cargar(true);
      this.ui.ok('Temporada guardada');
    } catch (e) {
      this.ui.error(e);
    } finally {
      this.guardando.set(null);
    }
  }

  async alternar(t: Temporada, abierta: boolean) {
    const ok = await this.ui.confirmar({
      titulo: abierta ? '¿Abrir la inscripción?' : '¿Cerrar la inscripción?',
      texto: abierta ? 'Se van a poder hacer inscripciones nuevas.' : 'No se van a poder hacer inscripciones nuevas hasta que la vuelvas a abrir. Los que ya están inscriptos siguen igual.',
      si: abierta ? 'Abrir' : 'Cerrar',
    });
    try {
      if (ok) {
        await firstValueFrom(this.catalogo.actualizarTemporada(t.tipo, { abierta }));
        this.ui.ok(abierta ? 'Inscripción abierta' : 'Inscripción cerrada');
      }
    } catch (e) {
      this.ui.error(e);
    }
    await this.catalogo.cargar(true).catch(() => {});
  }
}
