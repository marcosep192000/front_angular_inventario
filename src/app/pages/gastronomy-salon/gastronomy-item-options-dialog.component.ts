import { CommonModule } from '@angular/common';
import { Component, Inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';

import { GastronomyGroup } from '../../interfaces/gastronomy';

export interface GastronomyItemOptionsDialogData {
  product: { id: number; name: string };
  groups: GastronomyGroup[];
  quantity: number;
  observation: string;
  optionIds: number[];
}

export interface GastronomyItemOptionsDialogResult {
  quantity: number;
  observation: string;
  optionIds: number[];
}

@Component({
  selector: 'app-gastronomy-item-options-dialog',
  standalone: true,
  imports: [CommonModule, FormsModule, MatButtonModule, MatDialogModule, MatFormFieldModule, MatIconModule, MatInputModule],
  templateUrl: './gastronomy-item-options-dialog.component.html',
  styleUrl: './gastronomy-item-options-dialog.component.css',
})
export class GastronomyItemOptionsDialogComponent {
  quantity: number;
  observation: string;
  private readonly selectedIds = new Set<number>();
  validationMessage = '';

  constructor(
    @Inject(MAT_DIALOG_DATA) readonly data: GastronomyItemOptionsDialogData,
    private readonly dialogRef: MatDialogRef<GastronomyItemOptionsDialogComponent>,
  ) {
    this.quantity = data.quantity;
    this.observation = data.observation;
    data.optionIds.forEach(id => this.selectedIds.add(id));
  }

  isSelected(optionId: number): boolean { return this.selectedIds.has(optionId); }

  selectSingle(group: GastronomyGroup, optionId: number): void {
    group.options.forEach(option => this.selectedIds.delete(option.id));
    this.selectedIds.add(optionId);
    this.validationMessage = '';
  }

  toggleMultiple(group: GastronomyGroup, optionId: number): void {
    if (this.selectedIds.has(optionId)) {
      this.selectedIds.delete(optionId);
      this.validationMessage = '';
      return;
    }
    if (this.selectedCount(group) >= this.maximum(group)) {
      this.validationMessage = `${group.name}: máximo ${this.maximum(group)} selección${this.maximum(group) === 1 ? '' : 'es'}.`;
      return;
    }
    this.selectedIds.add(optionId);
    this.validationMessage = '';
  }

  canConfirm(): boolean { return this.quantity > 0 && this.data.groups.every(group => this.selectedCount(group) >= this.minimum(group) && this.selectedCount(group) <= this.maximum(group)); }

  confirm(): void {
    if (!this.canConfirm()) {
      this.validationMessage = this.validationError();
      return;
    }
    this.dialogRef.close({ quantity: Number(this.quantity), observation: this.observation.trim(), optionIds: Array.from(this.selectedIds) } satisfies GastronomyItemOptionsDialogResult);
  }

  cancel(): void { this.dialogRef.close(); }

  selectedCount(group: GastronomyGroup): number { return group.options.filter(option => this.selectedIds.has(option.id)).length; }
  minimum(group: GastronomyGroup): number { return Math.max(group.minSelections ?? 0, group.required ? 1 : 0); }
  maximum(group: GastronomyGroup): number { return group.selectionType === 'SINGLE' ? 1 : group.maxSelections; }

  private validationError(): string {
    if (this.quantity <= 0) return 'La cantidad debe ser mayor que cero.';
    const group = this.data.groups.find(current => this.selectedCount(current) < this.minimum(current) || this.selectedCount(current) > this.maximum(current));
    if (!group) return 'Revisá las opciones seleccionadas.';
    if (this.selectedCount(group) < this.minimum(group)) return `${group.name}: seleccioná al menos ${this.minimum(group)} opción${this.minimum(group) === 1 ? '' : 'es'}.`;
    return `${group.name}: máximo ${this.maximum(group)} selección${this.maximum(group) === 1 ? '' : 'es'}.`;
  }
}
