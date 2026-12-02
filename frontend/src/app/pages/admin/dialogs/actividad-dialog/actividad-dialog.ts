import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { firstValueFrom } from 'rxjs';
import { Actividad, Profesor } from '@core/models';
import { CatalogoService } from '@core/services/catalogo.service';
import { UiService } from '@core/services/ui.service';
import { mensajeError } from '@core/utils/formato';
import { DiasPicker } from '@shared/components/dias-picker/dias-picker';
import { ProfesoresService } from '@core/services/profesores.service';
import { ActividadesService } from '@core/services/actividades.service';

/** Crear o editar una actividad */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-actividad-dialog',
  imports: [FormsModule, MatDialogModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatIconModule, DiasPicker],
  templateUrl: './actividad-dialog.html',
  styleUrl: './actividad-dialog.css',
})
export class ActividadDialog {
  private actividadesSvc = inject(ActividadesService);
  private profesoresSvc = inject(ProfesoresService);
  a = inject<Actividad | null>(MAT_DIALOG_DATA);
  private ref = inject(MatDialogRef<ActividadDialog>);
  private ui = inject(UiService);
  catalogo = inject(CatalogoService);
  profes = signal<Profesor[]>([]);
  error = signal('');
  guardando = signal(false);
  m = {
    nombre: this.a?.nombre ?? '', tipo: this.a?.tipo ?? 'interna', profesorId: this.a?.profesorId ?? (null as number | null),
    espacioId: this.a?.espacioId ?? 1, cupo: this.a?.cupo ?? 20, dias: [...(this.a?.dias ?? [])], horaDesde: this.a?.horaDesde ?? '18:00', horaHasta: this.a?.horaHasta ?? '19:00',
  };

  /** Disciplinas para elegir (si se edita una clase con un nombre viejo, también aparece). */
  disciplinas = computed(() => {
    const l = (this.catalogo.catalogo()?.disciplinas ?? []).map((d) => d.nombre);
    return this.a?.nombre && !l.includes(this.a.nombre) ? [this.a.nombre, ...l] : l;
  });

  constructor() {
    this.catalogo.cargar(true).catch(() => { /* la alerta la muestra el interceptor */ });
    this.profesoresSvc.listar().subscribe({ next: (l) => this.profes.set(l.filter((p) => p.estado === 'aprobado')), error: (e) => this.ui.error(e, 'No se pudieron cargar los datos.') });
  }

  async guardar() {
    if (!this.m.nombre.trim() || !this.m.dias.length || !this.m.horaDesde || !this.m.horaHasta || this.m.horaHasta <= this.m.horaDesde) {
      return this.error.set('Completá disciplina, días y un horario válido.');
    }
    this.guardando.set(true);
    try {
      const cuerpo = { ...this.m, nombre: this.m.nombre.trim(), cupo: Number(this.m.cupo) || 1 };
      if (this.a) await firstValueFrom(this.actividadesSvc.editar(this.a.id, cuerpo));
      else await firstValueFrom(this.actividadesSvc.crear(cuerpo));
      this.ref.close(this.a ? 'Cambios guardados' : 'Actividad creada');
    } catch (e) {
      this.error.set(mensajeError(e));
      this.guardando.set(false);
    }
  }

  async eliminar() {
    if (!(await this.ui.confirmar({ titulo: `¿Eliminar ${this.a!.nombre}?`, texto: 'Se quita del calendario y de los listados de alumnos.', si: 'Eliminar', peligro: true }))) return;
    try {
      await firstValueFrom(this.actividadesSvc.eliminar(this.a!.id));
      this.ref.close('Actividad eliminada');
    } catch (e) { this.error.set(mensajeError(e)); }
  }
}
