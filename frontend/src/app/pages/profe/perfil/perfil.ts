import { ImpresionService } from '@core/services/impresion.service';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { firstValueFrom } from 'rxjs';
import { Profesor } from '@core/models';
import { UiService } from '@core/services/ui.service';
import { dni, iniciales, mensajeError } from '@core/utils/formato';
import { CarnetProfe } from '@shared/components/carnet-profe/carnet-profe';
import { PageHeader } from '@shared/components/page-header/page-header';
import { ProfesoresService } from '@core/services/profesores.service';
import { Card } from '@shared/components/card/card';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-profe-perfil',
  imports: [Card, FormsModule, MatButtonModule, MatIconModule, MatFormFieldModule, MatInputModule, PageHeader, CarnetProfe],
  templateUrl: './perfil.html',
  styleUrl: './perfil.css',
})
export class ProfePerfil {
  impresion = inject(ImpresionService);
  private profesoresSvc = inject(ProfesoresService);
  ui = inject(UiService);
  p = signal<Profesor | null>(null);
  m = { telefono: '', email: '', bio: '' };
  error = signal('');
  dniFmt = dni;
  ini = iniciales;

  constructor() {
    this.profesoresSvc.yo().subscribe({
      next: (p) => { this.p.set(p); this.m = { telefono: p.telefono ?? '', email: p.email ?? '', bio: p.bio ?? '' }; },
      error: (e) => this.ui.error(e),
    });
  }
  async guardar() {
    try {
      this.p.set(await firstValueFrom(this.profesoresSvc.actualizarPerfil(this.m)));
      this.error.set('');
      this.ui.ok('Datos guardados');
    } catch (e) { this.error.set(mensajeError(e)); }
  }
  async foto(ev: Event) {
    const el = ev.target as HTMLInputElement;
    const f = el.files?.[0];
    el.value = '';
    if (!f) return;
    try {
      this.p.set(await firstValueFrom(this.profesoresSvc.subirFoto(f)));
      this.ui.ok('Foto actualizada');
    } catch (e) { this.ui.error(e); }
  }
}
