import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '@core/services/auth.service';
import { UiService } from '@core/services/ui.service';
import { mensajeError } from '@core/utils/formato';

/** Cambio de clave. La primera vez (clave temporal) es obligatorio. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-clave',
  imports: [FormsModule, MatButtonModule, MatFormFieldModule, MatInputModule],
  templateUrl: './cambiar-clave.html',
  styleUrl: './cambiar-clave.css',
})
export class CambiarClave {
  auth = inject(AuthService);
  private router = inject(Router);
  private ui = inject(UiService);
  primera = !!inject(ActivatedRoute).snapshot.data['primera'];
  actual = '';
  nueva = '';
  repetida = '';
  error = signal('');
  cargando = signal(false);

  guardar() {
    if (!this.actual) return this.error.set('Escribí tu clave actual.');
    if (this.nueva.length < 6) return this.error.set('La clave nueva tiene que tener al menos 6 caracteres.');
    if (this.nueva !== this.repetida) return this.error.set('Las claves nuevas no coinciden.');
    this.cargando.set(true);
    this.auth.cambiarClave(this.actual, this.nueva).subscribe({
      next: () => {
        this.ui.ok('Clave cambiada');
        this.actual = this.nueva = this.repetida = '';
        this.cargando.set(false);
        this.error.set('');
        const rol = this.auth.rol();
        if (this.primera && rol) this.router.navigateByUrl(this.auth.inicioDe(rol));
      },
      error: (e) => {
        this.error.set(mensajeError(e));
        this.cargando.set(false);
      },
    });
  }
}
