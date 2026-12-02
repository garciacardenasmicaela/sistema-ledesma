import { Cargando } from '@shared/components/cargando/cargando';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { Actividad, Alumno, Solicitud } from '@core/models';
import { AuthService } from '@core/services/auth.service';
import { UiService } from '@core/services/ui.service';
import { DIAS, DIA_LARGO } from '@core/utils/formato';
import { PageHeader } from '@shared/components/page-header/page-header';
import { Vacio } from '@shared/components/vacio/vacio';
import { ExportacionService } from '@core/services/exportacion.service';
import { ActividadesService } from '@core/services/actividades.service';
import { SolicitudesService } from '@core/services/solicitudes.service';
import { Card } from '@shared/components/card/card';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-profe-inicio',
  imports: [Cargando, Card, RouterLink, MatButtonModule, MatIconModule, PageHeader, Vacio],
  templateUrl: './inicio.html',
  styleUrl: './inicio.css',
})
export class ProfeInicio {
  private solicitudes = inject(SolicitudesService);
  private actividadesSvc = inject(ActividadesService);
  private exportacion = inject(ExportacionService);
  private ui = inject(UiService);
  private auth = inject(AuthService);
  clases = signal<Actividad[]>([]);
  pendientes = signal(0);
  cargando = signal(true);
  primerNombre = computed(() => (this.auth.usuario()?.nombre ?? '').split(' ')[0]);
  semana = computed(() => DIAS.map((d) => ({ dia: DIA_LARGO[d], clases: this.clases().filter((a) => a.dias.includes(d)).sort((x, y) => x.horaDesde.localeCompare(y.horaDesde)) })));
  pct = (a: Actividad) => Math.min(100, Math.round((a.inscriptos / Math.max(1, a.cupo)) * 100));

  constructor() {
    this.actividadesSvc.mias().subscribe({ next: (l) => { this.clases.set(l); this.cargando.set(false); }, error: (e) => { this.ui.error(e); this.cargando.set(false); } });
    this.solicitudes.listar().subscribe({ next: (l) => this.pendientes.set(l.filter((s) => s.estado === 'pendiente').length), error: (e) => this.ui.error(e, 'No se pudieron cargar los datos.') });
  }

  async descargar(a: Actividad) {
    const r = await firstValueFrom(this.actividadesSvc.alumnos(a.id));
    this.exportacion.listadoAlumnos(a, r.alumnos);
  }
}
