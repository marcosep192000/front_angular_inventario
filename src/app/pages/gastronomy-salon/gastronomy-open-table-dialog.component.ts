import { CommonModule } from '@angular/common';
import { Component, Inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { ToastrService } from 'ngx-toastr';

import { GastronomyOrderRequest, GastronomyTable } from '../../interfaces/gastronomy';
import { GastronomyService } from '../../services/gastronomy.service';

export interface GastronomyOpenTableDialogData {
  table: GastronomyTable;
  refreshSalon: () => void;
}

@Component({
  selector: 'app-gastronomy-open-table-dialog',
  standalone: true,
  imports: [CommonModule, MatButtonModule, MatDialogModule, MatProgressSpinnerModule],
  templateUrl: './gastronomy-open-table-dialog.component.html',
  styleUrl: './gastronomy-open-table-dialog.component.css',
})
export class GastronomyOpenTableDialogComponent {
  opening = false;

  constructor(
    private readonly gastronomyService: GastronomyService,
    private readonly toastr: ToastrService,
    private readonly dialogRef: MatDialogRef<GastronomyOpenTableDialogComponent>,
    @Inject(MAT_DIALOG_DATA) readonly data: GastronomyOpenTableDialogData,
  ) {}

  cancel(): void {
    if (!this.opening) {
      this.dialogRef.close();
    }
  }

  confirm(): void {
    if (this.opening) {
      return;
    }

    this.opening = true;
    const request: GastronomyOrderRequest = {
      clientId: null,
      consumptionType: 'TABLE',
      tableId: this.data.table.id,
      observation: null,
    };

    this.gastronomyService.createOrder(request).subscribe({
      next: () => {
        this.dialogRef.close(true);
        this.toastr.success('Mesa abierta correctamente');
        this.data.refreshSalon();
      },
      error: error => {
        this.opening = false;
        this.toastr.error(error?.error?.message ?? 'No se pudo abrir la mesa.');
        this.data.refreshSalon();
      },
    });
  }
}
