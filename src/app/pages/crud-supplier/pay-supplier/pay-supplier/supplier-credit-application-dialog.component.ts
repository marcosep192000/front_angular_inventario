import { CommonModule } from '@angular/common';
import { Component, Inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { SupplierPaymentService } from '../../../../services/supplier-payment.service';
import { SupplierCreditBalance } from '../../../../interfaces/supplier-return';

interface CreditTargetInvoice {
  facturaId: number;
  numeroFactura: string;
  saldo: number;
  condicion: 'CONTADO' | 'CTA_CTE';
}

@Component({
  standalone: true,
  imports: [CommonModule, FormsModule, MatDialogModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatSelectModule],
  template: `<section class="d"><h2>Aplicar crédito</h2><mat-dialog-content><p>Disponible: {{data.credit.availableAmount|currency:'ARS':'symbol-narrow'}}</p><mat-form-field><mat-label>Factura destino</mat-label><mat-select [(ngModel)]="invoiceId"><mat-option *ngFor="let f of data.invoices" [value]="f.facturaId">{{f.numeroFactura}} · {{f.condicion}} · deuda {{f.saldo|currency:'ARS':'symbol-narrow'}}</mat-option></mat-select></mat-form-field><mat-form-field><mat-label>Importe</mat-label><input matInput type="number" [(ngModel)]="amount"><mat-error *ngIf="validacionImporte">{{validacionImporte}}</mat-error></mat-form-field><p *ngIf="error">{{error}}</p></mat-dialog-content><mat-dialog-actions align="end"><button mat-button mat-dialog-close>Cancelar</button><button mat-raised-button color="primary" [disabled]="saving || !!validacionImporte" (click)="save()">Aplicar</button></mat-dialog-actions></section>`,
  styles: [`.d{width:min(440px,94vw)}h2{margin:0;padding:16px;color:#fff;background:#5a348d}mat-dialog-content{display:grid;padding:18px;gap:8px}p{color:#b3261e}`],
})
export class SupplierCreditApplicationDialogComponent {
  invoiceId: number | null = null;
  amount: number | null = null;
  saving = false;
  error = '';
  signature = '';
  requestId = '';

  constructor(@Inject(MAT_DIALOG_DATA) public data: { credit: SupplierCreditBalance; invoices: CreditTargetInvoice[] }, private api: SupplierPaymentService, private ref: MatDialogRef<SupplierCreditApplicationDialogComponent>) {}

  get facturaDestino(): CreditTargetInvoice | undefined { return this.data.invoices.find(x => x.facturaId === this.invoiceId); }

  get validacionImporte(): string {
    const importe = Number(this.amount);
    if (!this.facturaDestino || this.amount == null || !Number.isFinite(importe) || importe <= 0) return 'Ingresá un importe mayor a cero';
    if (importe > Number(this.data.credit.availableAmount)) return `El importe máximo disponible es ${Number(this.data.credit.availableAmount).toLocaleString('es-AR', { style: 'currency', currency: 'ARS' })}.`;
    if (importe > this.facturaDestino.saldo) return `La deuda máxima aplicable es ${this.facturaDestino.saldo.toLocaleString('es-AR', { style: 'currency', currency: 'ARS' })}.`;
    return '';
  }

  save(): void {
    const f = this.facturaDestino;
    const amount = this.amount;
    const validation = this.validacionImporte;
    if (!f || amount === null || !Number.isFinite(amount) || validation) { this.error = validation; return; }
    if (!confirm('¿Confirmás aplicar el crédito?')) return;
    const content = `${this.data.credit.supplierReturnId}|${f.facturaId}|${amount}`;
    if (content !== this.signature) { this.signature = content; this.requestId = crypto.randomUUID?.() || `${Date.now()}-${Math.random()}`; }
    this.saving = true;
    this.api.applySupplierCredit(this.data.credit.supplierReturnId, { requestId: this.requestId, targetInvoiceProviderId: f.facturaId, amount, applicationDate: new Date().toISOString().slice(0, 10) }).subscribe({
      next: () => this.ref.close({ saved: true }),
      error: e => { this.error = e.status === 403 ? 'Sin permiso para gestionar créditos.' : e.status === 409 ? 'El crédito o la deuda cambiaron. Cerrá y volvé a abrir para actualizar los importes.' : e.status === 400 ? 'Revise los datos.' : 'No se pudo aplicar el crédito.'; this.saving = false; },
    });
  }
}
