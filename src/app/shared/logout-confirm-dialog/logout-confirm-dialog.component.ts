import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';

@Component({
  selector: 'app-logout-confirm-dialog', standalone: true,
  imports: [MatDialogModule, MatButtonModule],
  template: `<h2 mat-dialog-title>¿Cerrar sesión?</h2><mat-dialog-content>¿Estás seguro de que querés salir de Inventario Pixels?</mat-dialog-content><mat-dialog-actions align="end"><button mat-button type="button" (click)="close(false)">Cancelar</button><button mat-flat-button color="primary" type="button" (click)="close(true)">Cerrar sesión</button></mat-dialog-actions>`
})
export class LogoutConfirmDialogComponent {
  private readonly ref = inject(MatDialogRef<LogoutConfirmDialogComponent>);
  close(value: boolean): void { this.ref.close(value); }
}
