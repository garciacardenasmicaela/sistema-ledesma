import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { firstValueFrom } from 'rxjs';
import { Alquiler, AlquilerAnual, Tono } from '@core/models';
import { AlquileresService } from '@core/services/alquileres.service';
import { CatalogoService } from '@core/services/catalogo.service';
import { UiService } from '@core/services/ui.service';
import { DIA_TEXTO, cuando, diaCodigo, dni, fecha, hoyISO } from '@core/utils/formato';
import { AlquilerDialog } from '@pages/admin/dialogs/alquiler-dialog/alquiler-dialog';
import { Card } from '@shared/components/card/card';
import { Cargando } from '@shared/components/cargando/cargando';
import { Chip } from '@shared/components/chip/chip';
import { PageHeader } from '@shared/components/page-header/page-header';
import { Vacio } from '@shared/components/vacio/vacio';
import { SubirArchivoDialog } from '@shared/dialogs/subir-archivo-dialog/subir-archivo-dialog';

const TONO: Record<Alquiler['estado'], Tono> = { confirmada: 'ok', falta_comprobante: 'warn', finalizada: 'gray', cancelada: 'bad' };
const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-alquileres',
  imports: [MatButtonModule, MatIconModule, MatTooltipModule, PageHeader, Card, Cargando, Chip, Vacio],
  templateUrl: './alquileres.html',
  styleUrl: './alquileres.css',
})
export class Alquileres {
  private alquileresSvc = inject(AlquileresService);
  private dialog = inject(MatDialog);
  private ui = inject(UiService);

  /** Del año en curso: hoy, próximas y las que ya pasaron. */
  lista = signal<Alquiler[]>([]);
  historial = signal<AlquilerAnual[]>([]);
  cargando = signal(true);
  cuenta = computed(() => {
    const c = { hoy: 0, proximo: 0, paso: 0 };
    for (const x of this.lista()) if (x.estado !== 'cancelada') c[x.cuando]++;
    return c;
  });

  anio = Number(hoyISO().slice(0, 4));
  tono = TONO;
  etiqueta = { hoy: 'Hoy', proximo: 'Próximo', paso: 'Ya pasó' } as const;
  f = fecha;
  cuando = cuando;
  dniFmt = dni;
  dia = (iso: string) => DIA_TEXTO[diaCodigo(iso)];
  mes = (iso: string) => MESES[Number(iso.slice(5, 7)) - 1];

  constructor() {
    inject(CatalogoService).cargar().catch(() => { /* la alerta la muestra el interceptor */ });
    this.cargar();
  }

  cargar() {
    this.cargando.set(true);
    this.alquileresSvc.listar().subscribe({
      next: (l) => {
        // primero las de HOY (por hora), después las PRÓXIMAS (la más cercana primero) y abajo las que YA PASARON (la más reciente primero)
        const grupo = { hoy: 0, proximo: 1, paso: 2 } as const;
        this.lista.set([...l].sort((a, b) => {
          if (a.cuando !== b.cuando) return grupo[a.cuando] - grupo[b.cuando];
          const ab = `${a.fecha} ${a.horaDesde}`;
          const ba = `${b.fecha} ${b.horaDesde}`;
          return (a.cuando === 'paso' ? ba.localeCompare(ab) : ab.localeCompare(ba)) || a.id - b.id;
        }));
        this.cargando.set(false);
      },
      error: (e) => { this.ui.error(e, 'No se pudieron cargar las reservas.'); this.cargando.set(false); },
    });
    this.alquileresSvc.historial().subscribe({ next: (h) => this.historial.set(h), error: () => { /* alerta del interceptor */ } });
  }

  nueva() {
    this.dialog.open(AlquilerDialog, { width: '640px' }).afterClosed().subscribe((ok) => { if (ok) { this.ui.ok('Reserva guardada'); this.cargar(); } });
  }
  ver(x: Alquiler, cual: 'nota' | 'comprobante') {
    this.ui.verArchivo(this.alquileresSvc.urlArchivo(x.id, cual), cual === 'nota' ? 'Nota de pedido' : 'Comprobante de pago');
  }
  subir(x: Alquiler) {
    this.dialog.open(SubirArchivoDialog, { width: '440px' }).afterClosed().subscribe(async (f?: File) => {
      if (!f) return;
      try { await firstValueFrom(this.alquileresSvc.subirComprobante(x.id, f)); this.ui.ok('Reserva confirmada'); this.cargar(); }
      catch (e) { this.ui.error(e); }
    });
  }
  async cancelar(x: Alquiler) {
    if (!(await this.ui.confirmar({ titulo: '¿Cancelar la reserva?', texto: `${x.espacio} · ${fecha(x.fecha)} ${x.horaDesde} a ${x.horaHasta}. El horario queda libre.`, si: 'Cancelar reserva', no: 'Volver', peligro: true }))) return;
    this.alquileresSvc.cancelar(x.id).subscribe({ next: () => { this.ui.ok('Reserva cancelada'); this.cargar(); }, error: (e) => this.ui.error(e) });
  }

  /** Descarga el PDF del año. */
  async descargar(anio: number) {
    try {
      const blob = await firstValueFrom(this.alquileresSvc.pdfHistorial(anio));
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `alquileres_complejo_ledesma_${anio}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      this.ui.ok(`Descargando el historial de ${anio}`);
    } catch (e) {
      this.ui.error(e, 'No se pudo descargar el PDF.');
    }
  }
}
