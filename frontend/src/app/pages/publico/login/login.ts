import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { enSegundoPlano } from '@core/http/contexto';
import { AuthService } from '@core/services/auth.service';
import { mensajeError } from '@core/utils/formato';

const ACCESOS = {
  usuario: { etiqueta: 'DNI', ph: 'Ej: 30123456', num: true, desc: 'Tu carnet, tus pagos y tus avisos de vencimiento.' },
  profesor: { etiqueta: 'DNI', ph: 'Ej: 30123456', num: true, desc: 'Tus clases, horarios y listados de alumnos.' },
  admin: { etiqueta: 'Usuario', ph: 'Tu usuario', num: false, desc: 'Inscripciones, pagos, carnets, actividades y aprobaciones.' },
} as const;

type Acceso = keyof typeof ACCESOS;

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-login',
  imports: [FormsModule, MatButtonModule, MatButtonToggleModule, MatFormFieldModule, MatInputModule, MatIconModule, MatProgressSpinnerModule],
  templateUrl: './login.html',
  styleUrl: './login.css',
})
export class Login {
  private auth = inject(AuthService);
  private router = inject(Router);
  a = ACCESOS;
  acceso = signal<Acceso>('usuario');
  usuario = '';
  clave = '';
  ver = signal(false);
  error = signal('');
  cargando = signal(false);
  /** Contacto del complejo (lo edita la administración en Configuración). */
  contacto = signal<{ telefono: string; direccion: string; horario: string } | null>(null);

  constructor() {
    inject(HttpClient).get<{ telefono: string; direccion: string; horario: string }>('/api/publico/ajustes', { context: enSegundoPlano() })
      .subscribe({ next: (c) => this.contacto.set(c), error: () => {} });
    const rol = this.auth.rol();
    if (rol) this.router.navigateByUrl(this.auth.debeCambiarClave() ? '/primera-clave' : this.auth.inicioDe(rol));
  }

  entrar() {
    const u = this.usuario.trim();
    if (!u || !this.clave) return this.error.set(`Completá tu ${ACCESOS[this.acceso()].etiqueta.toLowerCase()} y tu clave.`);
    this.cargando.set(true);
    this.error.set('');
    this.auth.login(u, this.clave).subscribe({
      next: (r) => this.router.navigateByUrl(r.debeCambiarClave ? '/primera-clave' : this.auth.inicioDe(r.usuario.rol)),
      error: (e) => {
        this.error.set(mensajeError(e));
        this.cargando.set(false);
      },
    });
  }
}
