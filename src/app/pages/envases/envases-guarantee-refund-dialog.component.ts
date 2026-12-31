import { CommonModule } from '@angular/common';
import { Component, Inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatIconModule } from '@angular/material/icon';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { EnvasesService, GarantiaPendiente } from './envases.service';

@Component({standalone:true,imports:[CommonModule,FormsModule,MatDialogModule,MatButtonModule,MatFormFieldModule,MatInputModule,MatSelectModule,MatIconModule,MatPaginatorModule],
template:`
<section class="refund">
<header class="refund-header"><mat-icon>assignment_return</mat-icon><div><small>DEVOLUCIÓN DE GARANTÍA</small><h2>Recibir envases</h2></div></header>
<mat-dialog-content class="refund-body">
<ng-container *ngIf="!selected || browsing">
 <mat-form-field appearance="outline" class="search"><mat-label>Nombre, apellido, teléfono o comprobante</mat-label><mat-icon matPrefix>search</mat-icon><input matInput [(ngModel)]="query" (ngModelChange)="buscar()"></mat-form-field>
 <div class="result-table"><table><thead><tr><th>Comprobante</th><th>Nombre y apellido</th><th>Envase</th><th>Pendientes</th><th>Saldo</th></tr></thead><tbody><tr *ngFor="let item of paginaPendientes" [class.selected]="selected?.id===item.id" (click)="select(item)"><td>#{{item.ticket_id||'—'}}</td><td><strong>{{item.reference?.trim()||item.display_name?.trim()||'Sin identificar'}}</strong><small *ngIf="item.phone">{{item.phone}}</small></td><td>{{item.type_name}}</td><td>{{item.pending_quantity}} {{item.pending_quantity===1?'pendiente':'pendientes'}}</td><td class="amount">{{item.pending_refund|currency:'ARS'}}</td></tr><tr *ngIf="!loading&&!pendientes.length"><td colspan="5" class="empty">No hay garantías pendientes.</td></tr></tbody></table></div>
 <mat-paginator [length]="pendientes.length" [pageIndex]="pageIndex" [pageSize]="5" [pageSizeOptions]="[5]" hidePageSize showFirstLastButtons (page)="pageIndex=$event.pageIndex"></mat-paginator>
</ng-container>
<ng-container *ngIf="selected && !browsing"><section class="selected-guarantee"><button mat-stroked-button class="change" *ngIf="!directo" (click)="browsing=true">Cambiar garantía</button><small>Nombre y apellido</small><strong>{{selected.reference?.trim()||selected.display_name?.trim()||'Sin identificar'}}</strong><small>Comprobante #{{selected.ticket_id}} · {{selected.type_name}}</small><small>Pendientes: {{selected.pending_quantity}} · Saldo disponible: {{selected.pending_refund|currency:'ARS'}}</small><div class="refund-grid"><mat-form-field appearance="outline"><mat-label>Cantidad a devolver</mat-label><input matInput type="number" min="1" [max]="selected.pending_quantity" [(ngModel)]="quantity" (ngModelChange)="normalizeQuantity()"></mat-form-field><mat-form-field appearance="outline"><mat-label>Medio de pago</mat-label><mat-select [(ngModel)]="medioPago"><mat-option *ngFor="let m of medios" [value]="m.value">{{m.label}}</mat-option></mat-select></mat-form-field></div><div class="secondary">Precio unitario: {{selected.unit_amount|currency:'ARS'}} · Punto de Caja: {{data.puntoCajaId||'operativo'}}</div><div class="total"><span>Total a reintegrar</span><strong>{{refundAmount|currency:'ARS'}}</strong></div></section></ng-container>
</mat-dialog-content><mat-dialog-actions class="refund-footer"><button mat-button mat-dialog-close>Cancelar</button><button mat-flat-button color="primary" [disabled]="!valid||saving" (click)="confirm()">{{saving?'Registrando…':'Confirmar devolución'}}</button></mat-dialog-actions>
</section>`,
styles:[`.refund{width:600px;max-width:95vw;height:auto;max-height:85dvh;display:flex;flex-direction:column;overflow:hidden}.refund-header,.refund-footer{flex:0 0 auto}.refund-header{display:flex;align-items:center;gap:10px;background:var(--ip-primary,#593484);color:#fff;padding:10px 16px}.refund-header div{flex:1}.refund-header h2{margin:2px 0;font-size:18px}.refund-body{flex:0 1 auto;min-height:0;overflow-y:auto;padding:12px 16px}.search{width:100%;margin:0}.result-table{height:250px;border:1px solid #e5dfed;border-radius:8px;overflow:hidden}.result-table table{width:100%;border-collapse:collapse;font-size:13px}.result-table th{background:#f1eafb;color:#49306f;text-transform:uppercase;text-align:left;font-size:11px;padding:8px}.result-table td{padding:8px;border-top:1px solid #eee;cursor:pointer}.result-table tr.selected{background:#eadff8;box-shadow:inset 3px 0 var(--ip-primary,#593484)}.result-table td small{display:block;color:#6d6578}.amount{text-align:right}.selected-guarantee{position:relative;border:1px solid #e0d5ec;border-radius:9px;padding:10px;background:#faf8fc}.selected-guarantee small,.selected-guarantee strong{display:block}.selected-guarantee strong{color:#49306f;margin-bottom:5px}.change{position:absolute;right:10px;top:10px}.refund-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:8px}.refund-grid mat-form-field{width:100%}.secondary{color:#6d6578;font-size:13px;margin:2px 0 8px}.total{display:flex;justify-content:space-between;background:#f1eafb;border-radius:8px;padding:9px}.total strong{font-size:21px;color:#593484}.refund-footer{justify-content:flex-end;padding:10px 16px;border-top:1px solid #eee}@media(max-width:600px){.refund{width:100%}.refund-grid{grid-template-columns:1fr}}`]
})
export class EnvasesGuaranteeRefundDialogComponent {
 query='';pendientes:GarantiaPendiente[]=[];selected?:GarantiaPendiente;quantity=1;medioPago='EFECTIVO';loading=false;saving=false;error='';pageIndex=0;browsing=true;directo=false;
 get paginaPendientes(){const start=this.pageIndex*5;return this.pendientes.slice(start,start+5);}
 medios=[{value:'EFECTIVO',label:'Efectivo'},{value:'TRANSFERENCIA',label:'Transferencia'},{value:'MERCADO_PAGO',label:'Mercado Pago'},{value:'DEBITO',label:'Débito'},{value:'CREDITO',label:'Crédito'}];
 constructor(@Inject(MAT_DIALOG_DATA) public data:{puntoCajaId:number;garantia?:GarantiaPendiente},private api:EnvasesService,private ref:MatDialogRef<EnvasesGuaranteeRefundDialogComponent>){this.directo=!!data.garantia;this.browsing=!this.directo;this.buscar();}
 buscar(){this.loading=true;this.api.garantiasPendientes(this.query.trim()).subscribe({next:x=>{this.pendientes=[...(x||[])].sort((a,b)=>String(b.created_at||'').localeCompare(String(a.created_at||''))||b.id-a.id);this.loading=false;if(this.data.garantia){const f=this.pendientes.find(p=>p.id===this.data.garantia!.id);if(f)this.select(f);}},error:()=>{this.loading=false;}});}
 select(item:GarantiaPendiente){this.selected=item;this.quantity=1;this.browsing=false;}
 normalizeQuantity(){if(this.selected)this.quantity=Math.max(1,Math.min(this.selected.pending_quantity,Math.trunc(Number(this.quantity)||1)))}
 get refundAmount(){return this.selected?this.quantity*Number(this.selected.unit_amount||0):0}
 get valid(){return !!this.selected&&this.quantity>0&&this.quantity<=this.selected.pending_quantity&&!!this.medioPago&&!!this.data.puntoCajaId}
 confirm(){if(!this.valid||!this.selected||this.saving)return;this.saving=true;const key=crypto.randomUUID();this.api.reintegrarGarantia({guaranteeId:this.selected.id,quantity:this.quantity,medioPago:this.medioPago,puntoCajaId:this.data.puntoCajaId},key).subscribe({next:()=>this.ref.close(true),error:()=>this.saving=false});}
}
