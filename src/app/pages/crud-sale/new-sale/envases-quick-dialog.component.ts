import { CommonModule } from '@angular/common';
import { Component, Inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { EnvasesService, Prestamo } from '../../envases/envases.service';
import { EnvasesDialog } from '../../envases/envases-dialog.component';
import { EnvasesGuaranteeDialogComponent } from './envases-guarantee-dialog.component';
import { EnvasesGuaranteeRefundDialogComponent } from '../../envases/envases-guarantee-refund-dialog.component';
@Component({standalone:true,imports:[CommonModule,FormsModule,MatDialogModule,MatButtonModule,MatIconModule,MatFormFieldModule,MatInputModule],template:`<header><mat-icon>recycling</mat-icon><div><small>ACCESO RÁPIDO</small><h2>Envases retornables</h2></div><button mat-icon-button mat-dialog-close><mat-icon>close</mat-icon></button></header><mat-dialog-content><p class="hint">Elegí una operación.</p><div class="actions"><button mat-stroked-button color="primary" (click)="cobrarGarantia()">Cobrar garantía</button><button mat-stroked-button color="primary" (click)="open('Nuevo préstamo')">Prestar envases</button><button mat-stroked-button color="primary" (click)="open('Registrar devolución')">Recibir devolución</button><button mat-stroked-button color="primary" (click)="consult()">Consultar pendientes</button></div>@if(showPending){<mat-form-field appearance="outline" class="full"><mat-label>Buscar responsable</mat-label><input matInput [(ngModel)]="query"></mat-form-field><div class="pending">@for(loan of filtered;track loan.loan_id){<div><strong>{{loan.display_name}}</strong><span>{{loan.type_name}} · pendiente {{loan.pending}}</span></div>}@empty{<p>No hay préstamos pendientes.</p>}</div>}</mat-dialog-content><mat-dialog-actions align="end"><button mat-button mat-dialog-close>Cerrar</button></mat-dialog-actions>`,styles:[`header{display:flex;align-items:center;gap:12px;background:var(--ip-primary,#593484);color:#fff;padding:16px 20px}header div{flex:1}.actions{display:grid;gap:10px;margin:16px 0}.actions button{justify-content:flex-start;padding:12px}.full{width:100%}.pending{border:1px solid #e3deea;border-radius:9px}.pending div{padding:10px 12px;display:flex;flex-direction:column}`]})
export class EnvasesQuickDialogComponent {
  loans: Prestamo[] = []; showPending = false; query = '';
  constructor(@Inject(MAT_DIALOG_DATA) private data: any, private ref: MatDialogRef<EnvasesQuickDialogComponent>, private api: EnvasesService, private dialog: MatDialog) {}
  get filtered() { const q = this.query.toLowerCase().trim(); return this.loans.filter(x => !q || `${x.display_name} ${x.type_name}`.toLowerCase().includes(q)); }
  consult() { this.showPending = true; this.api.prestamos().subscribe(x => this.loans = x); }
  cobrarGarantia() { this.api.tipos().subscribe(tipos => this.dialog.open(EnvasesGuaranteeDialogComponent, { width: '520px', maxWidth: '95vw', data: { tipos } }).afterClosed().subscribe(x => x && this.ref.close({ garantia: x, reference: x.reference ?? null, phone: x.phone ?? null }))); }
  open(mode: 'Nuevo préstamo' | 'Registrar devolución') {
    if (mode === 'Registrar devolución') { this.dialog.open(EnvasesGuaranteeRefundDialogComponent, { width: '600px', maxWidth: '95vw', maxHeight: '85dvh', autoFocus: false, data: { puntoCajaId: this.data?.puntoCajaId } }).afterClosed().subscribe(); return; }
    this.api.tipos().subscribe(tipos => {
      this.api.prestamos().subscribe(loans => {
        this.api.responsables().subscribe(personas => {
          this.dialog.open(EnvasesDialog, { width: '560px', maxWidth: '95vw', data: { mode, tipos, prestamos: loans, personas } }).afterClosed().subscribe();
        });
      });
    });
  }
}
