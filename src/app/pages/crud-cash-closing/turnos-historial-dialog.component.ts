import { CommonModule } from '@angular/common';
import { Component, Inject, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { catchError, forkJoin, map, of } from 'rxjs';
import { TurnoCajaService } from '../../services/turno-caja.service';
import { TurnoVentasDialogComponent } from './turno-ventas-dialog.component';

@Component({
  standalone: true,
  imports: [CommonModule, FormsModule, MatDialogModule, MatButtonModule, MatIconModule, MatTooltipModule],
  template: `
    <section class="history-dialog">
      <header>
        <div>
          <small>CAJA DEL DÍA</small>
          <h2>Historial de turnos</h2>
          <p>{{data.cajaId ? 'Turnos correspondientes a esta sesión de caja.' : 'Consultá cierres, ventas y documentos del punto de caja.'}}</p>
        </div>
        <button mat-icon-button mat-dialog-close aria-label="Cerrar"><mat-icon>close</mat-icon></button>
      </header>
      <div class="filters">
        <label>Fecha <input type="date" [(ngModel)]="fecha"></label>
        <label>Vendedor <select [(ngModel)]="vendedor"><option value="">Todos disponibles</option><option *ngFor="let item of vendedores" [value]="item.id">{{nombre(item)}}</option></select></label>
        <label>Estado <select [(ngModel)]="estado"><option value="">Todos</option><option value="ABIERTO">Abierto</option><option value="CERRADO">Cerrado</option></select></label>
        <button mat-stroked-button (click)="limpiar()"><mat-icon>filter_alt_off</mat-icon> Limpiar</button>
      </div>
      <div class="history-table ip-table-scroll">
        <table class="ip-table">
          <thead><tr><th>Turno</th><th>Vendedor</th><th *ngIf="!data.cajaId">Punto de caja</th><th>Apertura</th><th>Cierre</th><th>Duración</th><th>Ventas</th><th>Total vendido</th><th>Estado</th><th class="actions">Acciones</th></tr></thead>
          <tbody>
            <tr *ngFor="let item of filtrados">
              <td><span class="badge">#{{item.id}}</span></td><td>{{nombre(item.usuarioResponsable)}}</td><td *ngIf="!data.cajaId">{{item.puntoCaja?.nombre || '—'}}</td>
              <td>{{item.fechaApertura | date:'dd/MM/yy HH:mm'}}</td><td>{{item.fechaCierre ? (item.fechaCierre | date:'dd/MM/yy HH:mm') : '—'}}</td><td>{{duracion(item)}}</td>
              <td>{{reportesCargados ? (item.cantidadVentas ?? 0) : '—'}}</td><td class="amount ip-table-amount">{{reportesCargados ? ((item.totalVendido ?? 0) | currency:'ARS':'symbol-narrow':'1.2-2') : '—'}}</td>
              <td><span class="state ip-table-status" [class.open]="item.estado==='ABIERTO'" [class.ip-table-status--ok]="item.estado==='ABIERTO'">{{item.estado}}</span></td>
              <td class="actions"><div class="ip-table-actions"><button mat-icon-button matTooltip="Ver ventas" aria-label="Ver ventas" (click)="ventas(item)"><mat-icon>insights</mat-icon></button><button mat-icon-button class="pdf" matTooltip="Descargar PDF" aria-label="Descargar PDF" (click)="descargar(item.id,'pdf')"><mat-icon>picture_as_pdf</mat-icon></button><button mat-icon-button class="excel" matTooltip="Descargar Excel" aria-label="Descargar Excel" (click)="descargar(item.id,'excel')"><mat-icon>table_view</mat-icon></button></div></td>
            </tr>
            <tr *ngIf="!filtrados.length"><td [attr.colspan]="data.cajaId ? 9 : 10" class="empty">No hay turnos que coincidan con los filtros.</td></tr>
          </tbody>
        </table>
      </div>
    </section>`,
  styles: [`
    .history-dialog{min-width:min(1120px,96vw);max-width:96vw;background:var(--ip-surface,#fff);color:var(--ip-text,#27232c)} header{display:flex;justify-content:space-between;gap:20px;padding:22px 26px;background:linear-gradient(135deg,#39216d,#7955bb);color:#fff}header h2{margin:3px 0;font-size:23px}header p{margin:0;opacity:.83;font-size:13px}header small{font-weight:800;letter-spacing:1px}.filters{display:flex;flex-wrap:wrap;gap:12px;align-items:end;padding:16px 22px;border-bottom:1px solid var(--ip-border,#e5deee);background:var(--ip-bg,#faf8fd)}.filters label{display:grid;gap:5px;color:var(--ip-muted,#675f70);font-size:12px;font-weight:700}.filters input,.filters select{height:36px;min-width:160px;padding:0 9px;border:1px solid #d9cdea;border-radius:7px;background:var(--ip-surface,#fff);color:inherit}.history-table{max-height:62vh;overflow:auto}.history-table table{width:100%;border-collapse:collapse;min-width:1090px}.history-table th{position:sticky;top:0;text-align:left}.history-table th,.history-table td{padding:12px 14px;border-bottom:1px solid var(--ip-border,#eee)}.badge{padding:4px 8px;border-radius:6px;background:#eee6f8;color:#533287;font-weight:800}.state{display:inline-block;padding:4px 8px;border-radius:12px;background:#f0eef2;color:#666;font-size:11px;font-weight:800}.state.open{background:#e5f6ea;color:#28743b}.amount{font-weight:700;color:#56338b;white-space:nowrap}.actions{white-space:nowrap;text-align:right}.pdf{color:#d32f2f}.excel{color:#238636}.empty{text-align:center;color:var(--ip-muted,#777);padding:30px!important}@media(max-width:700px){.history-dialog{min-width:96vw}.filters label{flex:1 1 42%}.filters input,.filters select{min-width:0;width:100%}header{padding:18px}.history-table{max-height:58vh}}
  `]
})
export class TurnosHistorialDialogComponent implements OnInit {
  fecha = ''; vendedor = ''; estado = '';
  reportesCargados = false;
  private filas: any[] = [];

  constructor(@Inject(MAT_DIALOG_DATA) public data: { turnos: any[]; cajaId?: number }, private turnos: TurnoCajaService, private dialog: MatDialog) { this.filas = [...(data.turnos || [])]; }

  ngOnInit(): void {
    const turnos = this.data.turnos || [];
    if (!turnos.length) { this.reportesCargados = true; return; }
    forkJoin(turnos.map(turno => this.turnos.ventas(turno.id).pipe(map(reporte => ({...turno, cantidadVentas: reporte?.cantidadVentas ?? 0, totalVendido: reporte?.totalBruto ?? reporte?.totalNeto ?? 0})), catchError(() => of({...turno, cantidadVentas: 0, totalVendido: 0}))))).subscribe({next: filas => { this.filas = filas; this.reportesCargados = true; }, error: () => this.reportesCargados = true});
  }

  get vendedores(): any[] { const vistos = new Map<number, any>(); for (const turno of this.filas) { const usuario = turno.usuarioResponsable; if (usuario?.id) vistos.set(usuario.id, usuario); } return [...vistos.values()]; }
  get filtrados(): any[] { return this.filas.filter(turno => (!this.fecha || (turno.fechaApertura || '').slice(0, 10) === this.fecha) && (!this.vendedor || String(turno.usuarioResponsable?.id) === this.vendedor) && (!this.estado || turno.estado === this.estado)); }
  nombre(usuario: any): string { return usuario ? ([usuario.nombre, usuario.apellido].filter(Boolean).join(' ') || usuario.email || 'Usuario') : '—'; }
  duracion(turno: any): string { const inicio = new Date(turno.fechaApertura).getTime(), fin = turno.fechaCierre ? new Date(turno.fechaCierre).getTime() : Date.now(); if (Number.isNaN(inicio)) return '—'; const minutos = Math.max(0, Math.floor((fin - inicio) / 60000)); return `${Math.floor(minutos / 60)} h ${minutos % 60} min`; }
  limpiar(): void { this.fecha = ''; this.vendedor = ''; this.estado = ''; }
  ventas(turno: any): void { this.turnos.ventas(turno.id).subscribe({ next: reporte => this.dialog.open(TurnoVentasDialogComponent, { data: reporte, maxWidth: '96vw' }) }); }
  descargar(id: number, formato: 'pdf' | 'excel'): void { (formato === 'pdf' ? this.turnos.pdf(id) : this.turnos.excel(id)).subscribe({ next: archivo => { const url = URL.createObjectURL(archivo); const enlace = document.createElement('a'); enlace.href = url; enlace.download = `turno-${id}.${formato === 'pdf' ? 'pdf' : 'xlsx'}`; enlace.click(); URL.revokeObjectURL(url); } }); }
}
