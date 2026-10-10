import { CommonModule } from '@angular/common';
import { Component, Inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { ToastrService } from 'ngx-toastr';

import { GastronomyConsumptionType, GastronomyOrderRequest, GastronomyOrderResponse } from '../../interfaces/gastronomy';
import { GastronomyService } from '../../services/gastronomy.service';

export interface GastronomyCounterOrderDialogData { consumptionType: 'PICKUP' | 'DELIVERY'; }

@Component({
  selector: 'app-gastronomy-counter-order-dialog',
  standalone: true,
  imports: [CommonModule, FormsModule, MatButtonModule, MatDialogModule, MatFormFieldModule, MatInputModule],
  templateUrl: './gastronomy-counter-order-dialog.component.html',
  styleUrl: './gastronomy-counter-order-dialog.component.css',
})
export class GastronomyCounterOrderDialogComponent {
  customerName = '';
  customerPhone = '';
  deliveryAddress = '';
  deliveryCity = '';
  deliveryReference = '';
  deliveryFee: number | null = null;
  observation = '';
  creating = false;
  submitted = false;

  constructor(
    private readonly api: GastronomyService,
    private readonly toastr: ToastrService,
    private readonly dialogRef: MatDialogRef<GastronomyCounterOrderDialogComponent>,
    @Inject(MAT_DIALOG_DATA) readonly data: GastronomyCounterOrderDialogData,
  ) {}

  get isDelivery(): boolean { return this.data.consumptionType === 'DELIVERY'; }
  get title(): string { return this.isDelivery ? 'Nuevo delivery' : 'Nuevo retiro'; }

  invalid(field: 'customerName' | 'customerPhone' | 'deliveryAddress' | 'deliveryFee'): boolean {
    if (!this.submitted || !this.isDelivery) return false;
    if (field === 'deliveryFee') return this.deliveryFee !== null && this.deliveryFee < 0;
    return !this[field].trim();
  }

  cancel(): void { if (!this.creating) this.dialogRef.close(); }

  create(): void {
    if (this.creating) return;
    this.submitted = true;
    if (this.isDelivery && (!this.customerName.trim() || !this.customerPhone.trim() || !this.deliveryAddress.trim() || (this.deliveryFee !== null && this.deliveryFee < 0))) return;
    this.creating = true;
    this.api.createOrder(this.request()).subscribe({
      next: order => { this.toastr.success(this.isDelivery ? 'Delivery creado correctamente' : 'Pedido de retiro creado correctamente'); this.dialogRef.close(order); },
      error: error => { this.creating = false; this.toastr.error(error?.error?.message ?? 'No se pudo crear el pedido.'); },
    });
  }

  private request(): GastronomyOrderRequest {
    const delivery = this.isDelivery;
    return {
      clientId: null,
      consumptionType: this.data.consumptionType as GastronomyConsumptionType,
      tableId: null,
      observation: this.text(this.observation),
      customerName: this.text(this.customerName),
      customerPhone: this.text(this.customerPhone),
      deliveryAddress: delivery ? this.text(this.deliveryAddress) : null,
      deliveryCity: delivery ? this.text(this.deliveryCity) : null,
      deliveryReference: delivery ? this.text(this.deliveryReference) : null,
      deliveryLatitude: null,
      deliveryLongitude: null,
      deliveryFee: delivery ? this.deliveryFee : null,
    };
  }

  private text(value: string): string | null { const trimmed = value.trim(); return trimmed || null; }
}
