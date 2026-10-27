import { CommonModule } from '@angular/common';
import { Component, Inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';

export interface GastronomyReservationConfirmDialogData {
  title: string;
  message: string;
  detail?: string;
  confirmLabel: string;
  icon: string;
  tone: 'primary' | 'danger' | 'warning';
}

@Component({
  selector: 'app-gastronomy-reservation-confirm-dialog',
  standalone: true,
  imports: [CommonModule, MatButtonModule, MatDialogModule, MatIconModule],
  templateUrl: './gastronomy-reservation-confirm-dialog.component.html',
  styleUrl: './gastronomy-reservation-confirm-dialog.component.css',
})
export class GastronomyReservationConfirmDialogComponent {
  confirming = false;

  constructor(
    @Inject(MAT_DIALOG_DATA) readonly data: GastronomyReservationConfirmDialogData,
    private readonly dialogRef: MatDialogRef<GastronomyReservationConfirmDialogComponent>,
  ) {}

  confirm(): void {
    if (this.confirming) return;
    this.confirming = true;
    this.dialogRef.close(true);
  }

  close(): void {
    if (!this.confirming) this.dialogRef.close(false);
  }
}
