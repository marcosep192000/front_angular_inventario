import { CommonModule } from '@angular/common';
import { Component, Inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { ChequeProveedor } from '../../../../../interfaces/cheque-proveedor';

export type AccionCheque = 'PAGAR' | 'RECHAZAR' | 'ANULAR';

export interface ChequeAccionDialogData {
  accion?: AccionCheque;
  cheque?: ChequeProveedor;
  pagoProveedor?: ConfirmacionPagoProveedor;
}

export interface ConfirmacionPagoProveedor {
  proveedor: string;
  factura: string;
  medioPago: string;
  totalFactura: string;
  saldoAnterior: string;
  importe: string;
  saldoRestante: string;
  esPagoTotal: boolean;
  chequePropio: boolean;
  numeroChequeEsperado?: string;
  numeroChequeSeleccionado?: string;
}

@Component({
  selector: 'app-cheque-accion-dialog',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, MatButtonModule, MatDialogModule, MatFormFieldModule, MatIconModule, MatInputModule, MatSelectModule],
  templateUrl: './cheque-accion-dialog.component.html',
  styleUrl: './cheque-accion-dialog.component.css',
})
export class ChequeAccionDialogComponent {
  readonly motivos = ['SIN_FONDOS', 'DEFECTO_FORMAL', 'CUENTA_CERRADA', 'ORDEN_NO_PAGAR', 'OTRO'];
  readonly form = this.fb.group({ motivo: ['', Validators.required], observacion: [''], fechaEfectiva: [this.hoy()] });

  constructor(
    @Inject(MAT_DIALOG_DATA) readonly data: ChequeAccionDialogData,
    private readonly fb: FormBuilder,
    private readonly dialogRef: MatDialogRef<ChequeAccionDialogComponent>,
  ) {
    const observacion = this.form.get('observacion')!;
    observacion.setValidators((control) => this.observacionObligatoria && !String(control.value ?? '').trim() ? { required: true } : null);
    this.form.get('motivo')?.valueChanges.subscribe(() => observacion.updateValueAndValidity());
    if (this.esPago) this.form.disable();
  }

  get esConfirmacionPagoProveedor(): boolean { return !!this.data.pagoProveedor; }
  get esPago(): boolean { return !this.esConfirmacionPagoProveedor && this.data.accion === 'PAGAR'; }
  get titulo(): string {
    if (this.esConfirmacionPagoProveedor) return 'Confirmar pago a proveedor';
    return this.esPago ? 'Pagar cheque' : this.data.accion === 'RECHAZAR' ? 'Rechazar cheque' : 'Anular cheque';
  }
  get textoBoton(): string {
    return this.esConfirmacionPagoProveedor ? 'Sí, registrar pago' : this.textoConfirmacion;
  }
  get iconoMostrado(): string {
    return this.esConfirmacionPagoProveedor ? 'fact_check' : this.icono;
  }
  get textoConfirmacion(): string { return this.esPago ? 'Confirmar pago' : this.data.accion === 'RECHAZAR' ? 'Confirmar rechazo' : 'Confirmar anulación'; }
  get icono(): string { return this.esPago ? 'payments' : this.data.accion === 'RECHAZAR' ? 'cancel' : 'block'; }
  get mensaje(): string {
    if (this.esPago) return 'Se registrará el pago efectivo del cheque y el movimiento correspondiente en Caja.';
    if (this.data.accion === 'RECHAZAR') return 'El rechazo revierte la imputación comercial del cheque; no genera un movimiento de Caja.';
    return 'La anulación administrativa revierte la imputación comercial; no es un rechazo bancario ni genera Caja.';
  }
  get observacionObligatoria(): boolean { return this.form.get('motivo')?.value === 'OTRO'; }

  confirmar(): void {
    if (this.esConfirmacionPagoProveedor) { this.dialogRef.close(true); return; }
    if (this.esPago) { this.dialogRef.close({}); return; }
    const observacion = this.form.get('observacion')?.value?.trim() ?? '';
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    const value = this.form.getRawValue();
    this.dialogRef.close({ motivo: value.motivo, observacion: observacion || null, fechaEfectiva: value.fechaEfectiva || null });
  }

  private hoy(): string { return new Date().toISOString().slice(0, 10); }
}
