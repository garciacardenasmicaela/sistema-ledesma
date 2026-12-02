import { Cargando } from '@shared/components/cargando/cargando';
import { ChangeDetectionStrategy, Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatTabsModule } from '@angular/material/tabs';
import { RouterLink } from '@angular/router';
import { catchError, combineLatest, debounceTime, distinctUntilChanged, filter, firstValueFrom, map, of, switchMap, tap } from 'rxjs';
import { Actividad, ComprobanteAdmin, FilaPago, ResumenPagos, TabPagos } from '@core/models';
import { CatalogoService } from '@core/services/catalogo.service';
import { UiService } from '@core/services/ui.service';
import { cuando, dni, fecha, pesos } from '@core/utils/formato';
import { PagoDialog } from '@pages/admin/dialogs/pago-dialog/pago-dialog';
import { RechazoDialog } from '@pages/admin/dialogs/rechazo-dialog/rechazo-dialog';
import { EstadoChip } from '@shared/components/estado-chip/estado-chip';
import { PageHeader } from '@shared/components/page-header/page-header';
import { PagoMesToggle } from '@shared/components/pago-mes-toggle/pago-mes-toggle';
import { Vacio } from '@shared/components/vacio/vacio';
import { BadgesService } from '@core/services/badges.service';
import { WhatsappService } from '@core/services/whatsapp.service';
import { ActividadesService } from '@core/services/actividades.service';
import { PagosService } from '@core/services/pagos.service';

type Tab = 'aprobar' | 'talonario' | 'proximo' | 'vencido' | 'pendiente' | 'aldia';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-pagos',
  imports: [FormsModule, RouterLink, MatPaginatorModule, Cargando, MatButtonModule, MatIconModule, MatTabsModule, MatFormFieldModule, MatInputModule, MatSelectModule, EstadoChip, PageHeader, PagoMesToggle, Vacio],
  templateUrl: './pagos.html',
  styleUrl: './pagos.css',
})
export class Pagos implements OnInit {
  private pagosSvc = inject(PagosService);
  private actividadesSvc = inject(ActividadesService);
  private whatsapp = inject(WhatsappService);
  private badges = inject(BadgesService);
  tabRuta = input<string>('', { alias: 'tab' });
  private dialog = inject(MatDialog);
  private ui = inject(UiService);
  private catalogo = inject(CatalogoService);
  comprobantes = signal<ComprobanteAdmin[]>([]);
  actividades = signal<Actividad[]>([]);
  resumen = signal<ResumenPagos | null>(null);

  // pestaña actual, paginada en el servidor
  filas = signal<FilaPago[]>([]);
  total = signal(0);
  cargandoLista = signal(true);
  q = signal('');
  filtroPago = signal<'nopago' | 'pago' | ''>('nopago');
  filtroAct = signal(0);
  pagina = signal(1);
  porPagina = signal(25);
  private recargar = signal(0);

  dniFmt = dni;
  f = fecha;
  p = pesos;
  cuotaBase = computed(() => this.catalogo.catalogo()?.precios?.['act'] ?? 0);
  cuando = cuando;

  tab = computed<Tab>(() => (['aprobar', 'talonario', 'proximo', 'vencido', 'pendiente', 'aldia'].includes(this.tabRuta()) ? this.tabRuta() : 'aprobar') as Tab);
  tabs = computed(() => {
    const r = this.resumen();
    return [
      { id: 'aprobar', texto: 'Comprobantes por aprobar', n: this.comprobantes().length },
      { id: 'talonario', texto: 'Cuota del mes (deben)', n: r?.talonario ?? '…' },
      { id: 'proximo', texto: 'Vencen pronto', n: r?.proximo ?? '…' },
      { id: 'vencido', texto: 'Vencidos', n: r?.vencido ?? '…' },
      { id: 'pendiente', texto: 'Sin primer pago', n: r?.pendiente ?? '…' },
      { id: 'aldia', texto: 'Al día', n: r?.aldia ?? '…' },
    ];
  });

  constructor() {
    this.catalogo.cargar().catch(() => { /* la alerta la muestra el interceptor */ });
    // cada cambio de pestaña, filtro o página pide solo esa página al servidor
    const texto$ = toObservable(this.q).pipe(map((q) => q.trim()), debounceTime(300), distinctUntilChanged());
    combineLatest([toObservable(this.tab), texto$, toObservable(this.filtroPago), toObservable(this.filtroAct), toObservable(this.pagina), toObservable(this.porPagina), toObservable(this.recargar)])
      .pipe(
        debounceTime(0),
        filter(([tab]) => tab !== 'aprobar'),
        tap(() => this.cargandoLista.set(true)),
        switchMap(([tab, q, pagoMes, actividadId, pagina, porPagina]) =>
          this.pagosSvc.pagina({ tab: tab as TabPagos, q, pagoMes: tab === 'talonario' ? pagoMes : '', actividadId: tab === 'talonario' ? actividadId : 0, pagina, porPagina })
            .pipe(catchError(() => of(null))),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((r) => {
        this.cargandoLista.set(false);
        if (!r) return;
        this.filas.set(r.items);
        this.total.set(r.total);
        const ultima = Math.max(1, Math.ceil(r.total / r.porPagina));
        if (r.pagina > ultima) this.pagina.set(ultima);
      });
    // al cambiar de pestaña se vuelve a la primera página y se limpia la búsqueda
    toObservable(this.tab).pipe(takeUntilDestroyed()).subscribe(() => { this.pagina.set(1); this.q.set(''); });
  }

  ngOnInit() {
    this.cargar();
    this.actividadesSvc.listar().subscribe({ next: (l) => this.actividades.set(l), error: (e) => this.ui.error(e, 'No se pudieron cargar los datos.') });
  }

  cargar() {
    this.recargar.update((n) => n + 1);
    this.pagosSvc.resumen().subscribe({ next: (r) => this.resumen.set(r), error: () => { /* alerta del interceptor */ } });
    this.pagosSvc.comprobantes('pendiente').subscribe({ next: (l) => this.comprobantes.set(l), error: (e) => this.ui.error(e, 'No se pudieron cargar los datos.') });
    this.badges.refrescar();
  }

  cambiarPagina(e: PageEvent) {
    this.porPagina.set(e.pageSize);
    this.pagina.set(e.pageIndex + 1);
  }

  ver(c: ComprobanteAdmin) {
    this.ui.verArchivo(this.pagosSvc.urlComprobante(c.id), `Comprobante · ${c.persona.apellido}, ${c.persona.nombre}`);
  }

  async aprobar(c: ComprobanteAdmin) {
    try {
      const r = await firstValueFrom(this.pagosSvc.aprobar(c.id));
      this.ui.ok(`Pago aprobado. El carnet de ${c.persona.nombre} queda habilitado hasta el ${fecha(r.vence)}.`);
      this.cargar();
    } catch (e) { this.ui.error(e); }
  }

  rechazar(c: ComprobanteAdmin) {
    this.dialog.open(RechazoDialog, { width: '480px' }).afterClosed().subscribe(async (r?: { motivo: string; mensaje: string }) => {
      if (!r) return;
      try {
        await firstValueFrom(this.pagosSvc.rechazar(c.id, r));
        this.ui.ok('Comprobante rechazado. La persona ve el motivo en su cuenta.');
        this.cargar();
      } catch (e) { this.ui.error(e); }
    });
  }

  pagoMes(x: FilaPago, pago: boolean) {
    this.pagosSvc.marcarMes(x.inscripcionId, pago).subscribe({
      next: () => {
        this.filas.update((l) => l.map((y) => (y.inscripcionId === x.inscripcionId ? { ...y, pagoMes: pago, estado: pago ? 'pago' : 'nopago' } : y)));
        this.resumen.update((r) => (r ? { ...r, talonario: r.talonario + (pago ? -1 : 1), pagaron: r.pagaron + (pago ? 1 : -1) } : r));
        this.ui.ok(pago ? `${x.nombre} ${x.apellido}: pagó el mes. Carnet habilitado.` : `${x.nombre} ${x.apellido}: marcado como no pagó.`);
      },
      error: (e) => this.ui.error(e),
    });
  }

  async nuevoMes() {
    if (!(await this.ui.confirmar({ titulo: '¿Empezar un mes nuevo?', texto: 'El sistema ya lo hace solo el 1° de cada mes. Si lo hacés ahora, todas las personas quedan como "No pagó el mes" (cuota básica) hasta que las marques.', si: 'Empezar mes nuevo' }))) return;
    this.pagosSvc.nuevoMes().subscribe({ next: () => { this.ui.ok('Mes nuevo iniciado'); this.cargar(); }, error: (e) => this.ui.error(e) });
  }

  pagar(x: FilaPago) {
    this.dialog.open(PagoDialog, { data: { inscripcionId: x.inscripcionId, nombre: `${x.apellido}, ${x.nombre}`, detalle: x.detalle, total: x.total, descuento: x.descuento ?? '' }, width: '560px' })
      .afterClosed().subscribe((vence?: string) => { if (vence) { this.ui.ok(`Pago registrado. Habilitado hasta el ${fecha(vence)}.`); this.cargar(); } });
  }

  avisar(x: FilaPago) {
    if (x.estado !== 'pendiente' && x.vence) return this.whatsapp.avisoVencimiento(x.telefono, x.nombre, x.detalle, fecha(x.vence));
    const txt = x.estado === 'vencido' ? `tu pago de ${x.detalle} venció el ${fecha(x.vence)}` : x.estado === 'pendiente' ? `todavía no registramos el pago de ${x.detalle} (${pesos(x.total)})` : `tu pago de ${x.detalle} vence el ${fecha(x.vence)}`;
    this.whatsapp.enviar(x.telefono, `Hola ${x.nombre}! Te escribimos del Complejo Deportivo Ledesma: ${txt}. Podés subir el comprobante desde tu cuenta. ¡Gracias!`);
  }
}
