import { ChangeDetectionStrategy, Component, ElementRef, inject, signal, viewChild } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { firstValueFrom } from 'rxjs';
import { Colegio, ColegioDetalle, Tono } from '@core/models';
import { CatalogoService } from '@core/services/catalogo.service';
import { UiService } from '@core/services/ui.service';
import { dni, fecha, hoyISO, pesos } from '@core/utils/formato';
import { ColegioAlumnosDialog } from '@pages/admin/dialogs/colegio-alumnos-dialog/colegio-alumnos-dialog';
import { ColegioLinkDialog } from '@pages/admin/dialogs/colegio-link-dialog/colegio-link-dialog';
import { ColegioNuevoDialog } from '@pages/admin/dialogs/colegio-nuevo-dialog/colegio-nuevo-dialog';
import { Carnet } from '@shared/components/carnet/carnet';
import { Chip } from '@shared/components/chip/chip';
import { PageHeader } from '@shared/components/page-header/page-header';
import { Vacio } from '@shared/components/vacio/vacio';
import { BadgesService } from '@core/services/badges.service';
import { ImpresionService } from '@core/services/impresion.service';
import { ColegiosService } from '@core/services/colegios.service';

const ESTADO: Record<Colegio['estado'], [string, Tono]> = {
  esperando: ['Esperando carga', 'gray'], por_aprobar: ['Por aprobar', 'warn'], aprobado: ['Aprobado', 'ok'], rechazado: ['Rechazado', 'bad'],
};

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-colegios',
  imports: [MatButtonModule, MatIconModule, PageHeader, Chip, Vacio, Carnet],
  templateUrl: './colegios.html',
  styleUrl: './colegios.css',
})
export class Colegios {
  private colegiosSvc = inject(ColegiosService);
  private impresion = inject(ImpresionService);
  private badges = inject(BadgesService);
  private dialog = inject(MatDialog);
  private ui = inject(UiService);
  private catalogo = inject(CatalogoService);
  hoja = viewChild<ElementRef<HTMLElement>>('hoja');
  lista = signal<Colegio[]>([]);
  imp = signal<ColegioDetalle | null>(null);
  modo = signal<'carnets' | 'resumen'>('carnets');
  precio = signal(0);
  estado = ESTADO;
  hoy = hoyISO();
  anio = hoyISO().slice(0, 4);
  p = pesos;
  f = fecha;
  dniFmt = dni;

  constructor() {
    this.cargar();
  }
  cargar() {
    this.colegiosSvc.listar().subscribe({ next: (l) => { this.lista.set(l); if (l[0]) this.precio.set(l[0].precio); }, error: (e) => this.ui.error(e) });
    this.catalogo.cargar().then((c) => this.precio.set(c.precios['esc'] ?? 0)).catch(() => { /* la alerta la muestra el interceptor */ });
    this.badges.refrescar();
  }
  nuevo() {
    this.dialog.open(ColegioNuevoDialog, { width: '480px' }).afterClosed().subscribe((r?: { linkToken: string }) => {
      if (!r) return;
      this.cargar();
      this.ui.ok('Colegio creado');
    });
  }
  link(c: Colegio) {
    this.dialog.open(ColegioLinkDialog, { data: { nombre: c.nombre, link: this.colegiosSvc.link(c.linkToken) }, width: '560px' });
  }
  private detalle(c: Colegio) {
    return firstValueFrom(this.colegiosSvc.detalle(c.id));
  }
  async alumnos(c: Colegio) {
    try {
      this.dialog.open(ColegioAlumnosDialog, { data: await this.detalle(c), width: '640px' });
    } catch (e) {
      this.ui.error(e, 'No se pudo abrir el listado de alumnos.');
    }
  }
  comprobante(c: Colegio) {
    this.ui.verArchivo(this.colegiosSvc.urlComprobante(c.id), `Comprobante · ${c.nombre}`);
  }
  async aprobar(c: Colegio) {
    try {
      const r = await firstValueFrom(this.colegiosSvc.aprobar(c.id));
      this.ui.ok(`Colegio aprobado. Ya se pueden imprimir ${r.alumnos} carnets.`);
      this.cargar();
    } catch (e) { this.ui.error(e); }
  }
  async rechazar(c: Colegio) {
    if (!(await this.ui.confirmar({ titulo: '¿Rechazar la carga?', texto: 'El colegio va a poder corregirla desde el mismo link.', si: 'Rechazar', peligro: true }))) return;
    this.colegiosSvc.rechazar(c.id).subscribe({ next: () => { this.ui.ok('Carga rechazada'); this.cargar(); }, error: (e) => this.ui.error(e) });
  }
  async carnets(c: Colegio) {
    try {
      this.imp.set(await this.detalle(c));
    } catch (e) {
      return this.ui.error(e, 'No se pudieron preparar los carnets.');
    }
    this.modo.set('carnets');
    setTimeout(() => this.impresion.imprimir(this.hoja()?.nativeElement, `Carnets · ${c.nombre}`), 600);
  }
  async resumen(c: Colegio) {
    try {
      this.imp.set(await this.detalle(c));
    } catch (e) {
      return this.ui.error(e, 'No se pudo preparar el resumen.');
    }
    this.modo.set('resumen');
    setTimeout(() => this.impresion.imprimir(this.hoja()?.nativeElement, `Constancia · ${c.nombre}`), 200);
  }
}
