import {Component,Inject} from '@angular/core';
import {CommonModule} from '@angular/common';
import {MAT_DIALOG_DATA,MatDialogModule} from '@angular/material/dialog';
import {MatButtonModule} from '@angular/material/button';
import {MatIconModule} from '@angular/material/icon';
import {MatTooltipModule} from '@angular/material/tooltip';
import {TurnoCajaService} from '../../services/turno-caja.service';

@Component({standalone:true,imports:[CommonModule,MatDialogModule,MatButtonModule,MatIconModule,MatTooltipModule],template:`
<section class="turno" aria-label="Resumen de ventas del turno">
  <header class="turno__header">
    <div>
      <small>VENTAS POR TURNO</small>
      <h2>{{data.usuario}}</h2>
    </div>
    <button mat-icon-button mat-dialog-close aria-label="Cerrar diálogo"><mat-icon>close</mat-icon></button>
  </header>

  <mat-dialog-content class="turno__content">
    <p class="download-error" *ngIf="error">{{error}}</p>

    <section class="summary" aria-label="Resumen del turno">
      <div class="section-heading"><h3>Resumen del turno</h3><span>Importes en pesos argentinos</span></div>
      <div class="cards">
        <article><span>Total vendido</span><strong>{{data.totalBruto|currency:'ARS'}}</strong></article>
        <article><span>Ventas</span><strong>{{data.cantidadVentas}}</strong></article>
        <article class="units"><span>Artículos vendidos</span><strong *ngFor="let a of articulosPorUnidad">{{a.cantidad}} <em>{{a.unidad}}</em></strong></article>
        <article><span>Ticket promedio</span><strong>{{data.ticketPromedio|currency:'ARS'}}</strong></article>
        <article class="returns"><span>Devoluciones</span><strong>{{data.devolucionesImporte|currency:'ARS'}}</strong></article>
        <article class="net"><span>Total neto</span><strong>{{data.totalNeto|currency:'ARS'}}</strong></article>
      </div>
    </section>

    <section class="products" aria-label="Productos vendidos">
      <div class="section-heading"><h3>Productos vendidos</h3><span>{{data.productos?.length || 0}} registros</span></div>
      <div class="table-wrap ip-table-scroll">
        <table class="ip-table">
          <thead><tr><th>Código</th><th>Descripción</th><th>Presentación</th><th class="numeric">Cantidad</th><th class="numeric">Importe</th></tr></thead>
          <tbody><tr *ngFor="let x of data.productos"><td>{{x.codigoBarras}}</td><td>{{x.producto}}</td><td>{{x.presentacion||x.unidad}}</td><td class="numeric">{{x.cantidad}}</td><td class="numeric amount ip-table-amount">{{x.importe|currency:'ARS'}}</td></tr></tbody>
        </table>
      </div>
    </section>

    <section class="payments" aria-label="Medios de pago">
      <div class="section-heading"><h3>Medios de pago</h3><span>Detalle de cobranzas</span></div>
      <div class="payment-grid"><article *ngFor="let p of pagos"><span>{{p.nombre}}</span><strong>{{p.importe|currency:'ARS'}}</strong></article></div>
    </section>

    <section class="current-account" aria-label="Cobranzas de cuenta corriente">
      <div><h3>Cobranzas de cuenta corriente</h3><p>Importe cobrado durante este turno.</p></div>
      <strong>{{data.cobranzasCuentaCorriente|currency:'ARS'}}</strong>
    </section>
  </mat-dialog-content>

  <mat-dialog-actions align="end" class="turno__actions">
    <button mat-stroked-button color="warn" [disabled]="!!descargando" (click)="descargar('pdf')"><mat-icon>{{descargando==='pdf'?'hourglass_top':'picture_as_pdf'}}</mat-icon> PDF</button>
    <button mat-stroked-button class="excel" [disabled]="!!descargando" (click)="descargar('excel')"><mat-icon>{{descargando==='excel'?'hourglass_top':'table_view'}}</mat-icon> Excel</button>
    <button mat-raised-button color="primary" mat-dialog-close>Cerrar</button>
  </mat-dialog-actions>
</section>`,styles:[`
:host{display:block}.turno{width:min(980px,calc(100vw - 32px));max-width:96vw;background:var(--ip-surface,#fff);color:var(--ip-text,#27232c);overflow:hidden}.turno__header{display:flex;align-items:center;justify-content:space-between;gap:18px;padding:20px 24px;background:linear-gradient(135deg,#342644,#59349A);color:#fff}.turno__header small{font-size:11px;font-weight:800;letter-spacing:1.1px;opacity:.86}.turno__header h2{margin:4px 0 0;font-size:23px;line-height:1.2}.turno__header button{color:#fff}.turno__content{display:block;max-height:min(68vh,720px);margin:0;padding:24px!important;background:var(--ip-surface,#fff)}.download-error{margin:0 0 16px;padding:10px 12px;border:1px solid #f2c5c5;border-radius:8px;background:#fff2f2;color:#8d1f2b}.section-heading{display:flex;justify-content:space-between;align-items:baseline;gap:16px;margin:0 0 12px}.section-heading h3,.current-account h3{margin:0;color:var(--ip-text,#342644);font-size:16px;font-weight:800}.section-heading span{color:var(--ip-muted,#655b6c);font-size:12px}.summary,.products,.payments{margin-bottom:28px}.cards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}.cards article,.payment-grid article{display:flex;flex-direction:column;gap:7px;padding:14px;border:1px solid var(--ip-border,#ded7e4);border-radius:10px;background:var(--ip-bg,#fbfafc)}.cards span,.payment-grid span{color:var(--ip-muted,#655b6c);font-size:12px;font-weight:700}.cards strong{color:#59349A;font-size:20px;font-weight:800;line-height:1.2}.cards .net{border-color:#342644;background:#342644}.cards .net span,.cards .net strong{color:#fff}.cards .returns strong{color:#9f3544}.cards .units strong{font-size:16px}.cards em{font-size:12px;font-style:normal;font-weight:700;color:var(--ip-muted,#655b6c)}.table-wrap{overflow:auto;border:1px solid var(--ip-border,#ded7e4);border-radius:10px}.table-wrap table{width:100%;min-width:680px;border-collapse:collapse}.table-wrap th{padding:12px 14px;text-align:left}.table-wrap td{padding:12px 14px;border-top:1px solid var(--ip-border,#ece8ef);font-size:13px}.numeric{text-align:right!important;white-space:nowrap}.amount{color:#59349A;font-weight:800}.payment-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px}.payment-grid strong{color:#59349A;font-size:16px;font-weight:800}.current-account{display:flex;align-items:center;justify-content:space-between;gap:20px;padding:16px;border:1px solid #342644;border-radius:10px;background:#342644;color:#fff}.current-account h3,.current-account p,.current-account>strong{color:#fff}.current-account p{margin:4px 0 0;opacity:.82;font-size:12px}.current-account>strong{font-size:21px;font-weight:800;white-space:nowrap}.turno__actions{display:flex;gap:10px;margin:0;padding:16px 24px!important;border-top:1px solid var(--ip-border,#ded7e4);background:var(--ip-bg,#fbfafc)}.turno__actions button{display:inline-flex;align-items:center;gap:6px}.turno__actions .excel{color:#236c43;border-color:#6ea783}@media (prefers-color-scheme:dark){.turno{background:var(--ip-surface,#24212a);color:var(--ip-text,#f5f2f7)}.turno__content{background:var(--ip-surface,#24212a)}.cards article,.payment-grid article{background:var(--ip-bg,#302b36);border-color:var(--ip-border,#504656)}.cards strong,.payment-grid strong,.amount{color:#fff}.cards .net{background:#342644;border-color:#735783}.section-heading h3{color:var(--ip-text,#f5f2f7)}.table-wrap{border-color:var(--ip-border,#504656)}.table-wrap th{background:#342644;color:#fff}.table-wrap td{border-color:var(--ip-border,#504656)}.table-wrap tbody tr:hover{background:var(--ip-bg,#302b36)}.current-account{background:#342644;border-color:#735783}.turno__actions{background:var(--ip-bg,#302b36);border-color:var(--ip-border,#504656)}}@media(max-width:720px){.turno{width:calc(100vw - 20px);max-width:calc(100vw - 20px)}.turno__header,.turno__content{padding-left:18px!important;padding-right:18px!important}.cards{grid-template-columns:repeat(2,minmax(0,1fr))}.turno__actions{padding:14px 18px!important;flex-wrap:wrap}.turno__actions button:last-child{margin-left:auto}}@media(max-width:440px){.cards{grid-template-columns:1fr}.current-account{align-items:flex-start;flex-direction:column;gap:8px}.turno__actions button{flex:1 1 auto;justify-content:center}.turno__actions button:last-child{margin-left:0}}
`,`
/* Estilos compartidos con Ventas facturadas y Detalles de ingresos. */
.turno__header{background:linear-gradient(135deg,#39216d,#7955bb)}
.cards article,.payment-grid article,.cards .net,.current-account{background:#fbfaff;border-color:#e6dff1;color:var(--ip-text,#27232c)}
.cards span,.payment-grid span,.section-heading span,.cards em,.current-account p{color:#786e87}
.cards strong,.payment-grid strong,.amount,.current-account>strong{color:#41276a}
.cards .net span,.cards .net strong,.current-account h3,.current-account p,.current-account>strong{color:inherit}
.cards .net span,.current-account p{color:#786e87}
.cards .net strong,.current-account>strong{color:#41276a}
.table-wrap{border-color:#e4deec}

.table-wrap td{border-top-color:#eee9f4}

.turno__actions{background:var(--ip-surface,#fff);border-top-color:#eee9f4}
@media (prefers-color-scheme:dark){
  .cards article,.payment-grid article,.cards .net,.current-account{background:var(--ip-surface-raised);border-color:var(--ip-border);color:var(--ip-text)}
  .cards span,.payment-grid span,.section-heading span,.cards em,.current-account p{color:var(--ip-muted)}
  .cards strong,.payment-grid strong,.amount,.current-account>strong{color:var(--ip-primary)}
  .cards .net span,.current-account p{color:var(--ip-muted)}
  .cards .net strong,.current-account>strong{color:var(--ip-primary)}
  .table-wrap,.table-wrap td{border-color:var(--ip-border)}
  .table-wrap tbody tr:hover,.turno__actions{background:var(--ip-surface-raised)}
}
`]})
export class TurnoVentasDialogComponent {
  pagos:{nombre:string,importe:number}[]=[]; articulosPorUnidad:{unidad:string, cantidad:number}[]=[]; descargando:''|'pdf'|'excel'=''; error='';
  constructor(@Inject(MAT_DIALOG_DATA) public data:any,private turnos:TurnoCajaService){this.pagos=Object.entries(data.totalesPorMedioPago||{}).map(([nombre,importe])=>({nombre,importe:Number(importe)}));const grupo=new Map<string,number>();for(const item of data.productos||[]){const unidad=item.unidad||'unidades';grupo.set(unidad,(grupo.get(unidad)||0)+Number(item.cantidad||0));}this.articulosPorUnidad=[...grupo].map(([unidad,cantidad])=>({unidad,cantidad}));}
  descargar(formato:'pdf'|'excel'):void { this.error=''; this.descargando=formato; (formato==='pdf'?this.turnos.pdf(this.data.turnoId):this.turnos.excel(this.data.turnoId)).subscribe({next:archivo=>{const url=URL.createObjectURL(archivo),enlace=document.createElement('a');enlace.href=url;enlace.download=`turno-${this.data.turnoId}.${formato==='pdf'?'pdf':'xlsx'}`;enlace.click();URL.revokeObjectURL(url);this.descargando='';},error:()=>{this.descargando='';this.error=`No se pudo descargar el ${formato.toUpperCase()} del turno.`;}}); }
}
