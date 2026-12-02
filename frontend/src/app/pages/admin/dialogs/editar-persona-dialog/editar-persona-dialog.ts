import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { firstValueFrom } from 'rxjs';
import { PersonaDetalle } from '@core/models';
import { CatalogoService } from '@core/services/catalogo.service';
import { TELEFONO_DE, mensajeError } from '@core/utils/formato';
import { PersonasService } from '@core/services/personas.service';

/** Editar los datos de contacto */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-editar-persona',
  imports: [FormsModule, MatDialogModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatAutocompleteModule],
  templateUrl: './editar-persona-dialog.html',
  styleUrl: './editar-persona-dialog.css',
})
export class EditarPersonaDialog {
  private personas = inject(PersonasService);
  private p = inject<PersonaDetalle>(MAT_DIALOG_DATA);
  private ref = inject(MatDialogRef<EditarPersonaDialog>);
  catalogo = inject(CatalogoService);
  telDe = TELEFONO_DE;
  m = { domicilio: this.p.domicilio ?? '', obraSocial: this.p.obraSocial ?? '', telefono: this.p.telefono, telefonoDe: this.p.telefonoDe };
  error = signal('');

  async guardar() {
    if (!this.m.telefono.trim()) return this.error.set('El teléfono no puede quedar vacío.');
    try {
      await firstValueFrom(this.personas.actualizar(this.p.id, this.m));
      this.ref.close(true);
    } catch (e) {
      this.error.set(mensajeError(e));
    }
  }
}
