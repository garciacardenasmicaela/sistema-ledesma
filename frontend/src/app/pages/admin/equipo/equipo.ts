import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '@core/services/auth.service';
import { Miembro, SistemaService } from '@core/services/sistema.service';
import { UiService } from '@core/services/ui.service';
import { Card } from '@shared/components/card/card';
import { Cargando } from '@shared/components/cargando/cargando';
import { PageHeader } from '@shared/components/page-header/page-header';
import { Vacio } from '@shared/components/vacio/vacio';

/** Cuentas del personal: administradores y portería. Altas, bajas y claves olvidadas. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-equipo',
  imports: [NgTemplateOutlet, FormsModule, MatButtonModule, MatIconModule, MatFormFieldModule, MatInputModule, MatSelectModule, PageHeader, Card, Cargando, Vacio],
  templateUrl: './equipo.html',
  styleUrl: './equipo.css',
})
export class Equipo {
  private svc = inject(SistemaService);
  private ui = inject(UiService);
  private auth = inject(AuthService);

  lista = signal<Miembro[]>([]);
  cargando = signal(true);
  guardando = signal(false);
  nuevo = { nombreVisible: '', usuario: '', rol: 'control' as 'admin' | 'control' };
  admins = computed(() => this.lista().filter((m) => m.rol === 'admin'));
  porteria = computed(() => this.lista().filter((m) => m.rol === 'control'));
  adminsActivos = computed(() => this.admins().filter((m) => m.activa).length);
  yo = computed(() => this.auth.usuario()?.sub ?? 0);

  constructor() {
    this.cargar();
  }

  cargar() {
    this.cargando.set(true);
    this.svc.equipo().subscribe({ next: (l) => { this.lista.set(l); this.cargando.set(false); }, error: () => this.cargando.set(false) });
  }

  /** Sugiere el usuario a partir del nombre (ej: "Laura Pérez" → laura.perez). */
  sugerir() {
    if (this.nuevo.usuario) return;
    const partes = this.nuevo.nombreVisible.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z ]/g, '').trim().split(/\s+/);
    this.nuevo.usuario = partes.length > 1 ? `${partes[0]}.${partes[partes.length - 1]}` : partes[0] ?? '';
  }

  async crear() {
    const n = this.nuevo;
    if (!n.nombreVisible.trim() || !n.usuario.trim()) return this.ui.aviso('Completá el nombre y el usuario.');
    this.guardando.set(true);
    try {
      const c = await firstValueFrom(this.svc.crearMiembro({ ...n, usuario: n.usuario.trim(), nombreVisible: n.nombreVisible.trim() }));
      await this.ui.credenciales(`Cuenta de ${n.nombreVisible.trim()}`, c, 'Pasale estos datos. Al entrar por primera vez, el sistema le pide elegir su propia clave.');
      this.nuevo = { nombreVisible: '', usuario: '', rol: 'control' };
      this.cargar();
    } catch {
      /* alerta del interceptor */
    } finally {
      this.guardando.set(false);
    }
  }

  async cambiarEstado(m: Miembro) {
    if (m.activa && !(await this.ui.confirmar({ titulo: `¿Dar de baja a ${m.nombreVisible}?`, texto: 'No va a poder entrar más al sistema. Se puede volver a activar cuando quieras.', si: 'Dar de baja', peligro: true }))) return;
    try {
      await firstValueFrom(this.svc.estadoMiembro(m.id, !m.activa));
      this.cargar();
    } catch { /* alerta del interceptor */ }
  }

  async blanquear(m: Miembro) {
    if (!(await this.ui.confirmar({ titulo: `¿Nueva clave para ${m.nombreVisible}?`, texto: 'Se genera una clave temporal y la anterior deja de funcionar.', si: 'Generar clave' }))) return;
    try {
      const c = await firstValueFrom(this.svc.blanquear(m.id));
      await this.ui.credenciales(`Nueva clave de ${m.nombreVisible}`, c, 'Al entrar, el sistema le pide elegir una clave nueva.');
      this.cargar();
    } catch { /* alerta del interceptor */ }
  }
}
