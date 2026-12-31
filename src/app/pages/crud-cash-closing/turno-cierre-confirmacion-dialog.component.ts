import { CommonModule, CurrencyPipe, DatePipe } from '@angular/common';
import { Component, Inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';

export interface TurnoCierreConfirmacionData {
  vendedor: string;
  fechaApertura?: string;
  totalVendido?: number;
}

@Component({
  standalone: true,
  imports: [CommonModule, CurrencyPipe, DatePipe, MatDialogModule, MatButtonModule, MatIconModule],
  template: `
    <section class="confirmacion-turno">
      <header>
        <span class="icono"><mat-icon>logout</mat-icon></span>
        <div><small>CAJA COMPARTIDA</small><h2>¿Cerrar turno?</h2></div>
      </header>
      <div class="contenido">
        <p>Estás por finalizar tu turno. Se generará el reporte de tus ventas y la caja general permanecerá abierta.</p>
        <dl>
          <div><dt>Vendedor</dt><dd>{{data.vendedor}}</dd></div>
          <div><dt>Horario de apertura</dt><dd>{{data.fechaApertura ? (data.fechaApertura | date:'dd/MM/yyyy HH:mm') : '—'}}</dd></div>
          <div *ngIf="data.totalVendido !== undefined"><dt>Total vendido</dt><dd class="total">{{data.totalVendido | currency:'ARS':'symbol-narrow':'1.2-2'}}</dd></div>
        </dl>
      </div>
      <footer>
        <button mat-stroked-button type="button" [disabled]="confirmando" (click)="cancelar()">Cancelar</button>
        <button mat-raised-button color="primary" type="button" [disabled]="confirmando" (click)="confirmar()">
          <mat-icon>{{confirmando ? 'hourglass_empty' : 'check_circle'}}</mat-icon>
          {{confirmando ? 'Cerrando...' : 'Confirmar cierre'}}
        </button>
      </footer>
    </section>
  `,
  styles: [`
    .confirmacion-turno{min-width:min(460px,92vw);color:var(--ip-text,#2f2938);background:var(--ip-surface,#fff)}
    header{display:flex;align-items:center;gap:13px;padding:21px 24px;color:#fff;background:linear-gradient(135deg,#39216d,#7955bb)}
    .icono{display:grid;place-items:center;width:40px;height:40px;border-radius:10px;background:rgba(255,255,255,.18)} header small{display:block;font-size:10px;font-weight:800;letter-spacing:.9px}h2{margin:3px 0 0;font-size:22px}
    .contenido{padding:22px 24px 8px}.contenido p{margin:0 0 18px;line-height:1.5;color:var(--ip-muted,#69616f)}dl{margin:0}dl div{display:flex;justify-content:space-between;gap:16px;padding:11px 0;border-top:1px solid #ece6f2}dt{font-size:12px;color:var(--ip-muted,#716878)}dd{margin:0;font-weight:700;text-align:right}.total{color:#56338b;font-size:17px}footer{display:flex;justify-content:flex-end;gap:9px;padding:18px 24px 22px}@media(max-width:520px){.confirmacion-turno{min-width:92vw}.contenido,header,footer{padding-left:18px;padding-right:18px}}
  `]
})
export class TurnoCierreConfirmacionDialogComponent {
  confirmando = false;

  constructor(
    @Inject(MAT_DIALOG_DATA) public data: TurnoCierreConfirmacionData,
    private dialogRef: MatDialogRef<TurnoCierreConfirmacionDialogComponent>,
  ) {}

  cancelar(): void { this.dialogRef.close(false); }

  confirmar(): void {
    if (this.confirmando) return;
    this.confirmando = true;
    this.dialogRef.close(true);
  }
}
