import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, Inject, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  MAT_DIALOG_DATA,
  MatDialogModule,
  MatDialogRef,
} from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatCheckboxModule } from '@angular/material/checkbox';
import {
  TicketReturnPreview,
  TicketService,
} from '../../../services/ticket.service';
import { CommonSaleService } from '../../../services/common-sale.service';
import { environments } from '../../../../environments/environments';
import { SaleCommon } from '../../../interfaces/sale-common';
import { finalize } from 'rxjs';
@Component({
  selector: 'app-return-preview-dialog',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatDialogModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatCheckboxModule,
  ],
  styles: [
    `
      :host {
        display: block;
        position: relative;
        width: 100%;
        min-width: 0;
        max-width: none;
        box-sizing: border-box;
        overflow: hidden;
        border-radius: 16px;
        background: #fff;
      }
      h2[mat-dialog-title] {
        margin: 0;
        padding: 20px 22px;
        color: #fff;
        background: linear-gradient(135deg, #39216d, #7955bb);
        font-size: 1.3rem;
      }
      .dialog {
        width: auto;
        max-height: min(60dvh, 560px);
        overflow-x: hidden;
        overflow-y: auto;
      }
      .dialog-close {
        position: absolute;
        top: 10px;
        right: 12px;
        width: 34px;
        height: 34px;
        border: 0;
        border-radius: 50%;
        color: #fff;
        background: transparent;
        cursor: pointer;
        font-size: 25px;
        line-height: 1;
      }
      .dialog-close:hover {
        background: rgba(255, 255, 255, 0.14);
      }
      .header {
        margin: 0 0 14px;
        color: #5f5369;
      }
      .cards {
        display: grid;
        gap: 12px;
      }
      .card {
        border: 1px solid #e4ddeb;
        border-radius: 10px;
        padding: 14px;
        background: #fff;
      }
      .card-head {
        display: flex;
        justify-content: space-between;
        gap: 10px;
        align-items: baseline;
      }
      .muted {
        color: #71677a;
        font-size: 0.85rem;
      }
      .metrics {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 8px;
        margin: 12px 0;
      }
      .metric {
        background: #f7f4f9;
        border-radius: 7px;
        padding: 8px;
      }
      .metric span {
        display: block;
        color: #71677a;
        font-size: 0.78rem;
      }
      .fields {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 12px;
        align-items: center;
      }
      .fields mat-form-field {
        width: 100%;
      }
      .total {
        margin: 16px 0;
        padding: 14px 16px;
        border-radius: 10px;
        background: #f0ebf5;
        display: flex;
        justify-content: space-between;
        color: #4c3f59;
      }
      .refund {
        border-top: 1px solid #ece7f0;
        padding: 10px 0;
      }
      .warn {
        color: #8a4b00;
      }
      .actions {
        display: flex;
        justify-content: flex-end;
        gap: 8px;
        margin: 0;
        padding: 14px 22px;
        border-top: 1px solid #eee9f4;
      }
      @media (max-width: 600px) {
        .metrics,
        .fields {
          grid-template-columns: 1fr;
        }
        .card-head {
          display: block;
        }
        .actions button {
          flex: 1 1 140px;
        }
      }
    `,
  ],
  template: `<h2 mat-dialog-title>Registrar devolución</h2>
    <button type="button" class="dialog-close" aria-label="Cerrar" (click)="ref.close()">×</button>
    <div mat-dialog-content class="dialog">
      <p *ngIf="loading">Cargando vista previa…</p>
      <p class="warn" *ngIf="error">{{ error }}</p>
      <ng-container *ngIf="preview"
        ><div class="header">
          <b>{{ preview.numero }}</b> · {{ preview.clientName }}<br /><span
            class="muted"
            >Estado fiscal: {{ preview.fiscalStatus || 'Interno' }}</span
          >
        </div>
        <p class="warn" *ngIf="!preview.eligible">{{ preview.reason }}</p>
        <p class="warn" *ngIf="fullyReturned">Esta factura ya fue devuelta completamente.</p>
        <p class="warn" *ngIf="partiallyReturned">Devolución parcial registrada.</p>
        <section class="cards" *ngIf="returnTrace?.creditNotes?.length"><article class="card" *ngFor="let note of returnTrace?.creditNotes"><b>{{ note.number }}</b><span class="muted"> · {{ note.date | date:'shortDate' }} · {{ note.amount | currency:'ARS' }} · {{ note.fiscalStatus || 'Interno' }}</span></article></section>
        <mat-checkbox [hidden]="fullyReturned" [disabled]="noAvailableProducts" [checked]="allSelected && !noAvailableProducts" [indeterminate]="someSelected" (change)="toggleAll($event.checked)">Seleccionar todos los productos disponibles</mat-checkbox>
        <p class="warn" *ngIf="noAvailableProducts">No quedan productos disponibles para devolver.</p>
        <section class="cards" [hidden]="fullyReturned">
          <article class="card" *ngFor="let l of groupedLines">
            <div class="card-head">
              <b>{{ l.productName }}</b
              ><span class="muted"
              >{{ l.presentation || '' }} {{ l.variant || '' }}<br *ngIf="l.compositePromotionName"/><b *ngIf="l.compositePromotionName">{{ l.compositePromotionName }}</b></span
              >
            </div>
            <div class="metrics">
              <div class="metric">
                <span>Vendida</span><b>{{ l.soldQuantity }}</b>
              </div>
              <div class="metric">
                <span>Devuelta</span><b>{{ l.returnedQuantity }}</b>
              </div>
              <div class="metric">
                <span>Disponible</span><b>{{ l.remainingQuantity }}</b>
              </div>
            </div>
            <div class="fields">
              <mat-form-field
                ><mat-label>A devolver</mat-label
                ><input
                  matInput
                  type="number"
                  min="0"
                  [max]="l.remainingQuantity"
                  [ngModel]="groupQuantity(l)"
                  (ngModelChange)="setGroupQuantity(l, $event)"
              /></mat-form-field>
              <div>
                <span class="muted">Precio original</span><br /><b>{{
                  l.originalUnitPrice | currency: 'ARS'
                }}</b
                ><br /><span class="muted"
                  >Subtotal: {{ subtotal(l) | currency: 'ARS' }}</span
                >
              </div>
            </div>
          </article>
        </section>
        <section class="total" [hidden]="fullyReturned">
          <span>Total de devolución</span
          ><strong>{{ total | currency: 'ARS' }}</strong>
        </section>
        <h3 [hidden]="fullyReturned">Reintegros</h3>
        <p class="warn" *ngIf="!fullyReturned && refundShortfall > 0">Falta asignar {{ refundShortfall | currency:'ARS' }} en reintegros.</p>
        <article class="refund" *ngFor="let r of preview.refunds" [hidden]="fullyReturned">
          <div class="fields">
            <div>
              <b>{{ r.medioPago }}</b
              ><br /><span class="muted"
                >Disponible: {{ r.availableToRefund | currency: 'ARS' }}</span
              >
            </div>
            <mat-form-field
              ><mat-label>Importe a reintegrar</mat-label
              ><input
                matInput
                type="number"
                min="0"
                [max]="r.availableToRefund"
                [(ngModel)]="refunds[r.medioPago]"
                  [disabled]="r.availableToRefund <= 0"
                  (ngModelChange)="normalizarReintegro(r.medioPago, r.availableToRefund)"
            /></mat-form-field>
          </div>
        </article>
        <p class="warn" [hidden]="fullyReturned">
          {{ retailReturnCommercialEnabled ? 'La devolución modificará stock y registrará el reintegro correspondiente en Caja' : 'Vista previa: la confirmación financiera permanece deshabilitada hasta su aceptación funcional.' }}
        </p></ng-container
      >
    </div>
    <div mat-dialog-actions class="actions">
      <button mat-button [disabled]="saving" (click)="ref.close()">
        Cerrar</button
      ><button *ngIf="!fullyReturned"
        mat-raised-button
        color="primary"
        [disabled]="!canConfirm"
        (click)="confirmReturn()"
      >
        Confirmar devolución
      </button>
    </div>`,
})
export class ReturnPreviewDialogComponent implements OnInit {
  readonly retailReturnCommercialEnabled =
    environments.retailReturnCommercialEnabled === true;
  preview: TicketReturnPreview | null = null;
  loading = true;
  saving = false;
  error = '';
  quantities: Record<number, number> = {};
  refunds: Record<string, number> = {};
  groupedLines: Array<TicketReturnPreview['lines'][number] & { lines: TicketReturnPreview['lines'] }> = [];
  returnTrace?: SaleCommon['returnTrace'];
  private requestId = crypto.randomUUID();
  constructor(
    @Inject(MAT_DIALOG_DATA) readonly data: { ticketId: number },
    private tickets: TicketService,
    private sales: CommonSaleService,
    private changeDetector: ChangeDetectorRef,
    readonly ref: MatDialogRef<ReturnPreviewDialogComponent>,
  ) {}
  ngOnInit() {
    console.log('[RET-PREVIEW] INIT ticketId=', this.data.ticketId);
    this.tickets.returnPreview(this.data.ticketId).pipe(
      finalize(() => {
        this.loading = false;
        this.changeDetector.detectChanges();
        console.log('[RET-PREVIEW] FINALIZE loading=false');
      }),
    ).subscribe({
      next: (p) => {
        console.log('[RET-PREVIEW] HTTP_OK');
        try {
          if (!p || !Array.isArray(p.lines) || !Array.isArray(p.refunds)) {
            throw new Error('La vista previa recibida no tiene el formato esperado.');
          }
          this.preview = p;
          p.lines.forEach((l) => (this.quantities[l.detailId] = 0));
          p.refunds.forEach((r) => (this.refunds[r.medioPago] = 0));
          this.groupedLines = this.buildGroupedLines(p.lines);
          console.log('[RET-PREVIEW] DATOS_PROCESADOS');
        } catch (e) {
          this.preview = null;
          this.error = e instanceof Error ? e.message : 'No se pudo procesar la vista previa de devoluciÃ³n.';
          console.error('[RET-PREVIEW] DATOS_ERROR', e);
        }
      },
      error: (e) => {
        console.error('[RET-PREVIEW] HTTP_ERROR', e);
        this.error =
          (typeof e?.error?.message === 'string' && e.error.message.trim()) ||
          (typeof e?.error?.error === 'string' && e.error.error.trim()) ||
          (typeof e?.error === 'string' && e.error.trim()) ||
          'No se pudo obtener la vista previa de devolución.';
      },
    });
  }
  subtotal(l: TicketReturnPreview['lines'][number]) {
    if ((l as any).lines) return this.groupQuantity(l as any) * l.originalUnitPrice;
    return (
      Math.min(
        Math.max(0, Number(this.quantities[l.detailId]) || 0),
        l.remainingQuantity,
      ) * l.originalUnitPrice
    );
  }
  normalizarReintegro(medioPago: string, disponible: number) {
    const value = Number(this.refunds[medioPago]) || 0;
    this.refunds[medioPago] = disponible <= 0 ? 0 : Math.max(0, Math.min(value, disponible));
  }
  get total() {
    return this.preview?.lines.reduce((s, l) => s + this.subtotal(l), 0) || 0;
  }
  get refundTotal() {
    return Object.values(this.refunds).reduce(
      (s, v) => s + (Number(v) || 0),
      0,
    );
  }
  get canConfirm() {
    return (
      this.retailReturnCommercialEnabled &&
      !!this.preview?.eligible &&
      !this.fullyReturned &&
      !this.noAvailableProducts &&
      this.total > 0 &&
      Math.abs(this.total - this.refundTotal) < 0.01 &&
      !this.saving
    );
  }
  get availableLines() { return this.preview?.lines.filter(line => Number(line.remainingQuantity) > 0) || []; }
  private buildGroupedLines(lines: TicketReturnPreview['lines']) {
    const groups = new Map<string, any>();
    lines.forEach(line => {
      const key = (line as any).compositePromotionGroup || [line.productId, line.presentationId ?? '', line.variantId ?? '', line.originalUnitPrice, line.presentation ?? '', line.variant ?? ''].join('|');
      const group = groups.get(key) || { ...line, detailId: key, soldQuantity: 0, returnedQuantity: 0, remainingQuantity: 0, maximumAmount: 0, lines: [] };
      group.soldQuantity += Number(line.soldQuantity) || 0; group.returnedQuantity += Number(line.returnedQuantity) || 0; group.remainingQuantity += Number(line.remainingQuantity) || 0; group.maximumAmount += Number(line.maximumAmount) || 0; group.lines.push(line);
      groups.set(key, group);
    });
    return [...groups.values()];
  }
  get noAvailableProducts() { return !!this.preview && this.availableLines.length === 0; }
  get allSelected() { return this.availableLines.length > 0 && this.availableLines.every(line => Number(this.quantities[line.detailId]) === Number(line.remainingQuantity)); }
  get someSelected() { return !this.allSelected && this.availableLines.some(line => Number(this.quantities[line.detailId]) > 0); }
  get refundShortfall() { return Math.max(0, this.total - this.refundTotal); }
  toggleAll(checked: boolean) {
    if (this.noAvailableProducts) return;
    this.availableLines.forEach(line => this.quantities[line.detailId] = checked ? Number(line.remainingQuantity) : 0);
    this.proposeRefunds();
  }
  onQuantityChange(line: TicketReturnPreview['lines'][number]) {
    this.quantities[line.detailId] = Math.max(0, Math.min(Number(this.quantities[line.detailId]) || 0, Number(line.remainingQuantity)));
    this.proposeRefunds();
  }
  groupQuantity(group: any) { return group.lines.reduce((sum: number, line: TicketReturnPreview['lines'][number]) => sum + (Number(this.quantities[line.detailId]) || 0), 0); }
  setGroupQuantity(group: any, value: number) {
    let pending = Math.max(0, Math.min(Number(value) || 0, Number(group.remainingQuantity) || 0));
    group.lines.forEach((line: TicketReturnPreview['lines'][number]) => { const quantity = Math.min(pending, Number(line.remainingQuantity) || 0); this.quantities[line.detailId] = quantity; pending -= quantity; });
    this.proposeRefunds();
  }
  private proposeRefunds() {
    let pending = this.total;
    (this.preview?.refunds || []).forEach(refund => {
      const amount = Math.min(Math.max(0, Number(refund.availableToRefund) || 0), pending);
      this.refunds[refund.medioPago] = amount;
      pending -= amount;
    });
  }
  get fullyReturned() { return !!this.preview?.lines.length && this.preview.lines.every(line => Number(line.remainingQuantity) <= 0); }
  get partiallyReturned() { return !!this.preview?.lines.some(line => Number(line.returnedQuantity) > 0) && !this.fullyReturned; }
  confirmReturn() {
    if (
      !this.retailReturnCommercialEnabled ||
      !this.canConfirm ||
      !this.preview
    )
      return;
    if (
      !confirm(
        `Confirmar devolución por ${this.total.toLocaleString('es-AR', { style: 'currency', currency: 'ARS' })}?`,
      )
    )
      return;
    this.saving = true;
    const ticketDetails = this.preview.lines
      .filter((l) => (this.quantities[l.detailId] || 0) > 0)
      .map((l) => ({
        idProduct: l.productId,
        presentationId: l.presentationId,
        variantId: l.variantId,
        quantity: this.quantities[l.detailId],
        unitPriceAmount: l.originalUnitPrice,
      }));
    const pagos = Object.entries(this.refunds)
      .filter(([, v]) => (Number(v) || 0) > 0)
      .map(([medioPago, monto]) => ({
        medioPago,
        monto: Number(monto),
        referencia: null,
      }));
    this.sales
      .saveCommon({
        requestId: this.requestId,
        originalTicketId: this.preview.ticketId,
        tipoDocumento: this.preview.tipoDocumento.replace(
          'FACTURA',
          'NOTA_CREDITO',
        ),
        client: this.preview.clientId,
        ctaCte: null,
        condicionVenta: 'CONTADO',
        observation: 'Devolución',
        subTotal: this.total,
        total: this.total,
        ticketDetails,
        pagos,
      } as any)
      .subscribe({
        next: () => this.ref.close(true),
        error: (e) => {
          this.saving = false;
          this.error =
            (typeof e?.error?.message === 'string' && e.error.message.trim()) ||
            (typeof e?.error?.error === 'string' && e.error.error.trim()) ||
            (typeof e?.error === 'string' && e.error.trim()) ||
            'No se pudo registrar la devolución.';
        },
      });
  }
}
