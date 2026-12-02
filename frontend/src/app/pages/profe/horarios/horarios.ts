import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { firstValueFrom } from 'rxjs';
import { Actividad, Solicitud } from '@core/models';
import { CatalogoService } from '@core/services/catalogo.service';
import { UiService } from '@core/services/ui.service';
import { fecha, mensajeError } from '@core/utils/formato';
import { Chip } from '@shared/components/chip/chip';
import { DiasPicker } from '@shared/components/dias-picker/dias-picker';
import { PageHeader } from '@shared/components/page-header/page-header';
import { Vacio } from '@shared/components/vacio/vacio';
import { BadgesService } from '@core/services/badges.service';
import { ActividadesService } from '@core/services/actividades.service';
import { SolicitudesService } from '@core/services/solicitudes.service';
import { Card } from '@shared/components/card/card';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-profe-horarios',
  imports: [Card, FormsModule, MatButtonModule, MatButtonToggleModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatIconModule, PageHeader, Chip, DiasPicker, Vacio],
  templateUrl: './horarios.html',
  styleUrl: './horarios.css',
})
export class ProfeHorarios {
  private solicitudes = inject(SolicitudesService);
  private actividadesSvc = inject(ActividadesService);
  private badges = inject(BadgesService);
  private ui = inject(UiService);
  catalogo = inject(CatalogoService);
  clases = signal<Actividad[]>([]);
  pedidos = signal<Solicitud[]>([]);
  tipo = signal<'cambio' | 'nueva'>('cambio');
  error = signal('');
  enviando = signal(false);
  m = { actividadId: 0, nombre: '', espacioId: 1, cupo: 20, dias: [] as string[], horaDesde: '18:00', horaHasta: '19:00' };
  f = fecha;

  constructor() {
    this.catalogo.cargar(true).catch(() => { /* la alerta la muestra el interceptor */ });
    this.cargar();
  }
  cargar() {
    this.actividadesSvc.mias().subscribe({
      next: (l) => {
        this.clases.set(l);
        if (!l.length) this.tipo.set('nueva');
        else if (!this.m.actividadId) this.m.actividadId = l[0].id;
      },
      error: (e) => this.ui.error(e, 'No se pudieron cargar tus clases.'),
    });
    this.solicitudes.listar().subscribe({ next: (l) => this.pedidos.set(l), error: (e) => this.ui.error(e, 'No se pudieron cargar los datos.') });
    this.badges.refrescar();
  }

  async enviar() {
    const m = this.m;
    if (!m.dias.length || !m.horaDesde || !m.horaHasta || m.horaHasta <= m.horaDesde) return this.error.set('Elegí los días y un horario válido.');
    if (this.tipo() === 'nueva' && !m.nombre.trim()) return this.error.set('Elegí la disciplina.');
    const cuerpo = this.tipo() === 'cambio'
      ? { tipo: 'cambio' as const, actividadId: m.actividadId, dias: m.dias, horaDesde: m.horaDesde, horaHasta: m.horaHasta }
      : { tipo: 'nueva' as const, nombre: m.nombre.trim(), espacioId: m.espacioId, cupo: Number(m.cupo) || 20, dias: m.dias, horaDesde: m.horaDesde, horaHasta: m.horaHasta };
    this.enviando.set(true);
    this.error.set('');
    try {
      await firstValueFrom(this.solicitudes.crear(cuerpo));
      this.ui.ok('Pedido enviado. Te avisamos cuando administración lo apruebe.');
      this.m = { ...this.m, nombre: '', dias: [] };
      this.cargar();
    } catch (e) { this.error.set(mensajeError(e)); }
    this.enviando.set(false);
  }
}
