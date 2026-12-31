import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatPaginatorModule } from '@angular/material/paginator';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { catchError, finalize, forkJoin, of } from 'rxjs';
import { AdministracionService } from '../../services/administracion.service';
import { EnvasesService, Prestamo, Tipo, Movimiento, Resumen, Responsable, GarantiaPendiente, ReintegroGarantia } from './envases.service';
import { EnvasesDialog, DialogData } from './envases-dialog.component';
import { EnvasesGuaranteeRefundDialogComponent } from './envases-guarantee-refund-dialog.component';

type Vista = 'PRESTAMOS' | 'HISTORIAL' | 'TIPOS_ENVASES';

@Component({
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatButtonModule,
    MatIconModule,
    MatDialogModule,
    MatPaginatorModule,
    MatTooltipModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
  ],
  templateUrl: './envases.component.html',
  styleUrl: './envases.component.css',
})
export class EnvasesComponent implements OnInit {
  api = inject(EnvasesService);
  private dialog = inject(MatDialog);
  private admin = inject(AdministracionService);
  vista: Vista = 'PRESTAMOS';
  loading = false;
  error = false;
  query = '';
  tipo = 0;
  estado = '';
  page = 0;
  size = 10;
  prestamos: Prestamo[] = [];
  tipos: Tipo[] = [];
  historial: Movimiento[] = [];
  personas = new Map<number, Responsable>();
  operadores = new Map<number, string>();
  vencidos = new Set<number>();
  resumen?: Resumen;
  valor = 0;
  sinValor = false;
  tienePlazo = false;
  garantias: GarantiaPendiente[] = [];
  garantiaQuery = '';
  garantiaPage = 0;
  garantiaSize = 10;
  get garantiasVista() { const q = this.garantiaQuery.trim().toLowerCase(); const rows = this.garantias.filter(g => [g.reference, g.display_name, g.phone, String(g.ticket_id), g.type_name].some(v => String(v ?? '').toLowerCase().includes(q))).sort((a,b) => String(b.created_at || '').localeCompare(String(a.created_at || '')) || b.id - a.id); return rows.slice(this.garantiaPage * this.garantiaSize, (this.garantiaPage + 1) * this.garantiaSize); }
  get garantiasFiltradas() { const q = this.garantiaQuery.trim().toLowerCase(); return this.garantias.filter(g => [g.reference, g.display_name, g.phone, String(g.ticket_id), g.type_name].some(v => String(v ?? '').toLowerCase().includes(q))); }
  reintegros: ReintegroGarantia[] = [];
  puntoCajaId = Number(localStorage.getItem('inventario-punto-caja') || localStorage.getItem('puntoCajaId') || 0);
  readonly labels: Record<string, string> = {
    PRESTAMO: 'PrÃ©stamo',
    DEVOLUCION: 'DevoluciÃ³n',
    CORRECCION: 'CorrecciÃ³n',
  };

  ngOnInit() {
    this.cargar();
  }
  cargar(vista: Vista = this.vista) {
    if (this.loading) return;
    if (this.vista !== vista) {
      this.query = '';
      this.tipo = 0;
      this.estado = '';
      this.page = 0;
    }
    this.vista = vista;
    this.loading = true;
    this.error = false;
    const historial = vista === 'HISTORIAL';
    forkJoin({
      tipos: this.api.tipos(),
      prestamos: this.api.prestamos(),
      personas: this.api.responsables(),
      resumen: this.api.resumen(),
      vencidos: this.api.vencidos(),
      historial: historial ? this.api.movimientos() : of([]),
      garantias: this.api.garantiasPendientes(),
      reintegros: this.api.reintegrosGarantias(),
      operadores:
        historial && this.api.admin ? this.admin.listarUsuarios().pipe(catchError(() => of([]))) : of([]),
    })
      .pipe(finalize(() => (this.loading = false)))
      .subscribe({
        next: (r) => {
          this.tipos = r.tipos;
          this.prestamos = r.prestamos;
          this.resumen = r.resumen;
          this.historial = r.historial;
          this.garantias = r.garantias;
          this.reintegros = r.reintegros;
          this.operadores = new Map(
            r.operadores.map((u) => [u.id, [u.nombre, u.apellido].filter(Boolean).join(' ')]),
          );
          this.personas = new Map(r.personas.map((b) => [b.id, b]));
          this.vencidos = new Set(r.vencidos.map((l) => l.loan_id));
          this.tienePlazo = r.tipos.some((t) => t.return_days != null);
          const valores = new Map(r.tipos.map((t) => [t.id, t.replacement_value]));
          this.sinValor = r.prestamos.some((l) => valores.get(l.type_id) == null);
          this.valor = r.prestamos.reduce((total, l) => total + l.pending * (valores.get(l.type_id) ?? 0), 0);
          this.page = Math.min(this.page, Math.max(0, Math.ceil(this.filas.length / this.size) - 1));
        },
        error: (err) => {
          this.error = true;
          if (err.status === 403) this.api.consultar().subscribe();
        },
      });
  }

  get filas() {
    const q = this.query.trim().toLocaleLowerCase();
    if (this.vista === 'TIPOS_ENVASES')
      return this.tipos.filter((t) => t.name.toLocaleLowerCase().includes(q));
    const match = (l: Prestamo | Movimiento) =>
      (!this.tipo || this.tipo === l.type_id) &&
      [l.display_name, this.personas.get(l.borrower_id)?.phone, l.type_name].some((s) =>
        s?.toLocaleLowerCase().includes(q),
      );
    if (this.vista === 'HISTORIAL') return this.historial.filter(match);
    return this.prestamos.filter((l) => match(l) && (!this.estado || this.estado === this.status(l)));
  }
  status(l: Prestamo) {
    return this.vencidos.has(l.loan_id) ? 'Vencido' : l.due_date ? 'En plazo' : 'Sin plazo';
  }
  totalGarantiasPendientes(): number { return this.garantias.reduce((total, g) => total + Number(g.pending_refund || 0), 0); }
  totalGarantiasCantidad(): number { return this.garantias.reduce((total, g) => total + Number(g.pending_quantity || 0), 0); }
  reintegrarGarantia(garantia: GarantiaPendiente): void { this.dialog.open(EnvasesGuaranteeRefundDialogComponent, { width: '600px', maxWidth: '95vw', maxHeight: '85dvh', autoFocus: false, data: { puntoCajaId: this.puntoCajaId, garantia } }).afterClosed().subscribe(changed => { if (changed) this.cargar(); }); }
  cambiarBusquedaGarantias(value: string): void { this.garantiaQuery = value; this.garantiaPage = 0; }
  private today = Date.parse(
    new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Argentina/Buenos_Aires' }).format(new Date()),
  );
  dias(l: Prestamo) {
    return Math.floor((this.today - Date.parse(l.loan_date)) / 86400000);
  }
  abrir(mode: DialogData['mode'], loan?: Prestamo, tipo?: Tipo) {
    this.dialog
      .open(EnvasesDialog, {
        width: '560px',
        maxWidth: '95vw',
        maxHeight: '94dvh',
        autoFocus: false,
        data: {
          mode,
          loan,
          tipo,
          prestamos: this.prestamos,
          tipos: this.tipos,
          personas: [...this.personas.values()],
        } as DialogData,
      })
      .afterClosed()
      .subscribe((changed) => {
        if (changed) this.cargar();
      });
  }
}


