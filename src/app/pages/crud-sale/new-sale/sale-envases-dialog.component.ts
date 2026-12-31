import { CommonModule } from '@angular/common';
import { Component, Inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { Asociacion, Tipo } from '../../envases/envases.service';

export interface SaleEnvasesData { rows: { type: Tipo; required: number }[]; consumidorFinal: boolean; }
export interface SaleEnvasesResult { borrowerId: number | null; reference: string | null; phone: string | null; exchanges: { typeId: number; emptyReturned: number }[]; guarantees: { typeId: number; quantity: number; unitAmount: number }[]; }

@Component({
  standalone: true,
  imports: [CommonModule, FormsModule, MatDialogModule, MatButtonModule, MatIconModule, MatInputModule, MatFormFieldModule],
  templateUrl: './sale-envases-dialog.component.html',
  styleUrl: './sale-envases-dialog.component.css',
})
export class SaleEnvasesDialogComponent {
  reference = '';
  phone = '';
  firstName = ''; lastName = '';
  returned: Record<number, number> = {};
  guaranteed: Record<number, number> = {};
  constructor(@Inject(MAT_DIALOG_DATA) public data: SaleEnvasesData, private ref: MatDialogRef<SaleEnvasesDialogComponent>) {}
  get valid() { return this.data.rows.every(r => Number(this.returned[r.type.id] ?? 0) + Number(this.guaranteed[r.type.id] ?? 0) <= r.required) && (!!this.firstName.trim() && !!this.lastName.trim()); }
  accept() {
    if (!this.valid) return;
    this.ref.close({ borrowerId: null, reference: `${this.firstName.trim()} ${this.lastName.trim()}`, phone: this.phone.trim() || null,
      exchanges: this.data.rows.map(r => ({ typeId: r.type.id, emptyReturned: Math.max(0, Math.min(r.required, Math.trunc(Number(this.returned[r.type.id] ?? 0)))) })),
      guarantees: this.data.rows.filter(r => Number(this.guaranteed[r.type.id] ?? 0) > 0).map(r => ({ typeId: r.type.id, quantity: Math.trunc(Number(this.guaranteed[r.type.id])), unitAmount: Number(r.type.replacement_value ?? 0) })) });
  }
}
