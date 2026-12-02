import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { Ajustes, Disciplina, Espacio } from '@core/models';
import { CatalogoService } from '@core/services/catalogo.service';
import { UiService } from '@core/services/ui.service';
import { Card } from '@shared/components/card/card';
import { PageHeader } from '@shared/components/page-header/page-header';

/** Lo que el complejo puede cambiar sin programador: espacios y datos de contacto/mensajes. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-configuracion',
  imports: [FormsModule, MatButtonModule, MatIconModule, MatFormFieldModule, MatInputModule, RouterLink, PageHeader, Card],
  templateUrl: './configuracion.html',
  styleUrl: './configuracion.css',
})
export class Configuracion {
  catalogo = inject(CatalogoService);
  private ui = inject(UiService);
  nuevoEspacio = '';
  editando = signal<number | null>(null);
  nombreEditado = '';
  ajustes: Ajustes = { telefono: '', direccion: '', horario: '', mensajeVencimiento: '' };
  guardando = signal(false);
  disciplinas = signal<Disciplina[]>([]);
  nuevaDisciplina = '';
  editandoDisc = signal<number | null>(null);
  nombreDisc = '';

  constructor() {
    this.catalogo.cargar(true).then((c) => (this.ajustes = { ...c.ajustes })).catch(() => {});
    this.cargarDisciplinas();
  }

  // ---------------------------------------------------------------- disciplinas
  cargarDisciplinas() {
    this.catalogo.disciplinas().subscribe({ next: (l) => this.disciplinas.set(l), error: () => {} });
  }

  private async trasDisciplina() {
    this.cargarDisciplinas();
    await this.catalogo.cargar(true).catch(() => {});
  }

  async agregarDisciplina() {
    if (!this.nuevaDisciplina.trim()) return;
    try {
      await firstValueFrom(this.catalogo.crearDisciplina(this.nuevaDisciplina.trim()));
      this.nuevaDisciplina = '';
      await this.trasDisciplina();
    } catch { /* alerta del interceptor */ }
  }

  editarDisc(d: Disciplina) {
    this.editandoDisc.set(d.id);
    this.nombreDisc = d.nombre;
  }

  async guardarDisc(d: Disciplina) {
    try {
      await firstValueFrom(this.catalogo.editarDisciplina(d.id, { nombre: this.nombreDisc.trim() }));
      this.editandoDisc.set(null);
      await this.trasDisciplina();
    } catch { /* alerta del interceptor */ }
  }

  async alternarDisc(d: Disciplina) {
    if (d.activa && !(await this.ui.confirmar({ titulo: `¿Dejar de ofrecer ${d.nombre}?`, texto: 'Los profes no la ven más para pedir horarios. Las clases que ya existen siguen igual.', si: 'Dejar de ofrecer' }))) return;
    try {
      await firstValueFrom(this.catalogo.editarDisciplina(d.id, { activa: !d.activa }));
      await this.trasDisciplina();
    } catch { /* alerta del interceptor */ }
  }

  private async refrescar() {
    await this.catalogo.cargar(true).catch(() => {});
  }

  async agregar() {
    if (!this.nuevoEspacio.trim()) return;
    try {
      await firstValueFrom(this.catalogo.crearEspacio(this.nuevoEspacio.trim()));
      this.nuevoEspacio = '';
      await this.refrescar();
    } catch { /* alerta del interceptor */ }
  }

  editar(e: Espacio) {
    this.editando.set(e.id);
    this.nombreEditado = e.nombre;
  }

  async guardarNombre(e: Espacio) {
    try {
      await firstValueFrom(this.catalogo.editarEspacio(e.id, { nombre: this.nombreEditado.trim() }));
      this.editando.set(null);
      await this.refrescar();
    } catch { /* alerta del interceptor */ }
  }

  async alternar(e: Espacio) {
    if (e.activo && !(await this.ui.confirmar({ titulo: `¿Dejar de usar ${e.nombre}?`, texto: 'No aparece más para nuevas clases ni reservas. Lo ya cargado queda igual, y se puede volver a activar.', si: 'Dejar de usar' }))) return;
    try {
      await firstValueFrom(this.catalogo.editarEspacio(e.id, { activo: !e.activo }));
      await this.refrescar();
    } catch { /* alerta del interceptor */ }
  }

  ejemplo() {
    return (this.ajustes.mensajeVencimiento || '').replace(/\{nombre\}/g, 'Juan').replace(/\{servicio\}/g, 'Pileta libre').replace(/\{vence\}/g, '10/12/2026');
  }

  async guardarAjustes() {
    if (!this.ajustes.mensajeVencimiento.includes('{vence}')) return this.ui.aviso('El mensaje tiene que incluir {vence} para decir la fecha.');
    this.guardando.set(true);
    try {
      this.ajustes = { ...(await firstValueFrom(this.catalogo.guardarAjustes(this.ajustes))) };
      await this.refrescar();
    } catch { /* alerta del interceptor */ } finally { this.guardando.set(false); }
  }
}
