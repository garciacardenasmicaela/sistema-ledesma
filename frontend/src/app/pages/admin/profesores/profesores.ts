import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatTabsModule } from '@angular/material/tabs';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { Credenciales, Profesor, Solicitud } from '@core/models';
import { CatalogoService } from '@core/services/catalogo.service';
import { UiService } from '@core/services/ui.service';
import { dni, fecha } from '@core/utils/formato';
import { ProfesorDialog } from '@pages/admin/dialogs/profesor-dialog/profesor-dialog';
import { Chip } from '@shared/components/chip/chip';
import { PageHeader } from '@shared/components/page-header/page-header';
import { Vacio } from '@shared/components/vacio/vacio';
import { VerCarnetDialog } from '@shared/dialogs/ver-carnet-dialog/ver-carnet-dialog';
import { BadgesService } from '@core/services/badges.service';
import { ProfesoresService } from '@core/services/profesores.service';
import { SolicitudesService } from '@core/services/solicitudes.service';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-profesores',
  imports: [RouterLink, MatButtonModule, MatIconModule, MatTabsModule, PageHeader, Chip, Vacio],
  templateUrl: './profesores.html',
  styleUrl: './profesores.css',
})
export class Profesores implements OnInit {
  private solicitudesSvc = inject(SolicitudesService);
  private profesoresSvc = inject(ProfesoresService);
  private badges = inject(BadgesService);
  tabRuta = input<string>('', { alias: 'tab' });
  private dialog = inject(MatDialog);
  private ui = inject(UiService);
  private catalogo = inject(CatalogoService);
  profes = signal<Profesor[]>([]);
  solicitudes = signal<Solicitud[]>([]);
  tab = computed(() => (this.tabRuta() === 'solicitudes' ? 'solicitudes' : 'lista'));
  pendientes = computed(() => this.solicitudes().filter((s) => s.estado === 'pendiente').length);
  dniFmt = dni;
  f = fecha;

  ngOnInit() {
    this.cargar();
  }
  cargar() {
    this.profesoresSvc.listar().subscribe({ next: (l) => this.profes.set(l), error: (e) => this.ui.error(e) });
    this.solicitudesSvc.listar().subscribe({
      next: (l) => this.solicitudes.set([...l].sort((a, b) => Number(b.estado === 'pendiente') - Number(a.estado === 'pendiente') || b.id - a.id)),
      error: (e) => this.ui.error(e, 'No se pudieron cargar las solicitudes.'),
    });
    this.badges.refrescar();
  }

  nuevo() {
    this.dialog.open(ProfesorDialog, { width: '600px' }).afterClosed().subscribe((c?: Credenciales) => {
      if (!c) return;
      this.cargar();
      this.ui.credenciales('Profesor creado', c);
    });
  }
  carnet(p: Profesor) {
    this.dialog.open(VerCarnetDialog, { data: { profe: p }, width: '480px' });
  }
  async clave(p: Profesor) {
    if (!(await this.ui.confirmar({ titulo: 'Nueva clave', texto: `Se genera una clave temporal para ${p.nombreCompleto}. La anterior deja de funcionar.`, si: 'Generar clave' }))) return;
    try {
      this.ui.credenciales('Nueva clave', await firstValueFrom(this.profesoresSvc.nuevaClave(p.id)));
    } catch (e) { this.ui.error(e); }
  }

  async aprobar(s: Solicitud, forzar = false) {
    try {
      await firstValueFrom(this.solicitudesSvc.aprobar(s.id, forzar));
      this.ui.ok('Solicitud aprobada. Ya figura en el calendario.');
      this.cargar();
    } catch (e) {
      const r = e as HttpErrorResponse;
      if (r.status === 409 && r.error?.choque) {
        if (await this.ui.confirmar({ titulo: 'Hay una superposición', texto: r.error.message, si: 'Aprobar igual' })) this.aprobar(s, true);
      } else this.ui.error(e);
    }
  }
  async rechazar(s: Solicitud) {
    if (!(await this.ui.confirmar({ titulo: '¿Rechazar la solicitud?', texto: `Se le avisa a ${s.profesor.nombre} en su cuenta.`, si: 'Rechazar', peligro: true }))) return;
    this.solicitudesSvc.rechazar(s.id).subscribe({ next: () => { this.ui.ok('Solicitud rechazada'); this.cargar(); }, error: (e) => this.ui.error(e) });
  }
}
