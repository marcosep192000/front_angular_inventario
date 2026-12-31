import { CommonModule } from '@angular/common';
import { Component, Inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { CompositePromotion } from '../../../interfaces/composite-promotion';

export interface PromotionSelectionDialogData { promotions: CompositePromotion[]; }

@Component({
  selector: 'app-promotion-selection-dialog', standalone: true,
  imports: [CommonModule, FormsModule, MatButtonModule, MatDialogModule, MatFormFieldModule, MatIconModule, MatInputModule],
  templateUrl: './promotion-selection-dialog.component.html', styleUrl: './promotion-selection-dialog.component.css',
})
export class PromotionSelectionDialogComponent {
  query = '';
  constructor(private readonly dialogRef: MatDialogRef<PromotionSelectionDialogComponent, CompositePromotion | undefined>, @Inject(MAT_DIALOG_DATA) readonly data: PromotionSelectionDialogData) {}
  get promotions(): CompositePromotion[] {
    const query = this.query.trim().toLocaleLowerCase();
    return [...this.data.promotions].filter(promotion => !query || promotion.name.toLocaleLowerCase().includes(query)).sort((first, second) => Number(second.availability > 0) - Number(first.availability > 0) || first.name.localeCompare(second.name));
  }
  select(promotion: CompositePromotion): void { if (promotion.availability > 0) this.dialogRef.close(promotion); }
  close(): void { this.dialogRef.close(); }
  trackPromotion(_: number, promotion: CompositePromotion): number { return promotion.id; }
}
