import { ImpresionService } from '@core/services/impresion.service';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { PersonaResumen, Profesor } from '@core/models';
import { UiService } from '@core/services/ui.service';
import { CarnetPersona } from '@shared/components/carnet-persona/carnet-persona';
import { CarnetProfe } from '@shared/components/carnet-profe/carnet-profe';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-ver-carnet',
  imports: [MatDialogModule, MatButtonModule, MatIconModule, CarnetPersona, CarnetProfe],
  templateUrl: './ver-carnet-dialog.html',
  styleUrl: './ver-carnet-dialog.css',
})
export class VerCarnetDialog {
  impresion = inject(ImpresionService);
  d = inject<{ persona?: PersonaResumen; profe?: Profesor }>(MAT_DIALOG_DATA);
  ui = inject(UiService);
}
