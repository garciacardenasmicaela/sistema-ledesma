import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { DomSanitizer } from '@angular/platform-browser';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-archivo',
  imports: [MatDialogModule, MatButtonModule],
  templateUrl: './archivo-dialog.html',
  styleUrl: './archivo-dialog.css',
})
export class ArchivoDialog {
  d = inject<{ titulo: string; src: string; pdf: boolean }>(MAT_DIALOG_DATA);
  seguro = inject(DomSanitizer).bypassSecurityTrustResourceUrl(this.d.src);
}
