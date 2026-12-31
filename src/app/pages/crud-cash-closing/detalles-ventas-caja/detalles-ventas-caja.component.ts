import { CommonModule } from '@angular/common';
import { Component, Inject, OnInit, Optional } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { catchError, forkJoin, map, of, switchMap } from 'rxjs';
import { Client } from '../../../interfaces/Client';
import { detalleCajaTipoContado } from '../../../interfaces/detalleCajaTipoContado';
import { SaleCommon } from '../../../interfaces/sale-common';
import { CajaService } from '../../../services/caja.service';
import { ClientService } from '../../../services/client.service';
import { TicketService } from '../../../services/ticket.service';
import { PagoTicketRequest } from '../../../interfaces/pago-ticket';
import { DetallesIngresosCajaPorFacturaComponent } from '../detalles-ingresos-caja-por-factura/detalles-ingresos-caja-por-factura.component';
import { ImptimirTicketComponent } from '../../crud-sale/imprimir-ticket/imptimir-ticket/imptimir-ticket.component';
import { ReturnPreviewDialogComponent } from '../../crud-sale/return-preview-dialog/return-preview-dialog.component';

interface VentaEmitida { movimiento: detalleCajaTipoContado; movimientos: detalleCajaTipoContado[]; montoCaja: number; ticket?: SaleCommon; cliente?: Client; }
interface PagoVisible { medio: string; monto: number; }

@Component({
  selector: 'app-detalles-ventas-caja', standalone: true,
  imports: [CommonModule, MatDialogModule, MatButtonModule, MatIconModule, MatTooltipModule],
  templateUrl: './detalles-ventas-caja.component.html', styleUrl: './detalles-ventas-caja.component.css'
})
export class DetallesVentasCajaComponent implements OnInit {
  cargando = true;
  ventas: VentaEmitida[] = [];
  errorCarga: string | null = null;

  constructor(private readonly cajaService: CajaService, private readonly ticketService: TicketService, private readonly clientService: ClientService,
    private readonly dialog: MatDialog, private readonly dialogRef: MatDialogRef<DetallesVentasCajaComponent>,
    @Optional() @Inject(MAT_DIALOG_DATA) readonly data: { cajaId?: number; puntoCajaId?: number } | null) {}

  ngOnInit(): void {
    if (this.data?.cajaId) {
      this.ticketService.facturasCajaEmision(this.data.cajaId).subscribe({
        next: tickets => this.cargarVentas([], tickets),
        error: error => this.manejarErrorCarga(error)
      });
      return;
    }
    this.cajaService.getDetalleCajaContado(this.data?.puntoCajaId).subscribe({
      next: movimientos => this.ticketService.facturasCajaEmisionActual(this.data?.puntoCajaId).subscribe({
        next: tickets => this.cargarVentas(movimientos, tickets),
        error: error => this.manejarErrorCarga(error)
      }),
      error: error => this.manejarErrorCarga(error)
    });
  }

  private manejarErrorCarga(error: any): void {
    this.errorCarga = error?.error?.message || error?.error?.error || 'No se pudieron consultar las ventas facturadas de esta caja.';
    this.cargando = false;
  }

  private esVenta(movimiento: detalleCajaTipoContado): boolean {
    const categoria = String(movimiento.categoriaMovimiento || '').toUpperCase();
    const comprobante = String(movimiento.numeroComprobante || '').toUpperCase();
    return movimiento.tipo === 'INGRESO' && (categoria === 'VENTA' || /^(FACTURA|FC[-\s]?|FA[-\s]?)/.test(comprobante));
  }

  private esNumeroTicket(value: unknown): boolean {
    return /^(FA|FB|FC|NCA|NCB|NCC|NDA|NDB|NDC)\b/i.test(String(value || '').trim());
  }

  private claveComprobante(value: unknown): string {
    return String(value || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  }

  private cargarVentas(movimientos: detalleCajaTipoContado[], ticketsEmitidos: SaleCommon[] = []): void {
    const agrupadas = new Map<string, VentaEmitida>();
    movimientos.filter(movimiento => this.esVenta(movimiento)).forEach(movimiento => {
      const comprobante = this.numeroFactura(movimiento) || `venta-${movimiento.id}`;
      const clave = this.claveComprobante(comprobante);
      const existente = agrupadas.get(clave);
      if (existente) { existente.montoCaja += Number(movimiento.monto || 0); existente.movimientos.push(movimiento); }
      else agrupadas.set(clave, { movimiento, movimientos: [movimiento], montoCaja: Number(movimiento.monto || 0) });
    });
    ticketsEmitidos.forEach(ticket => {
      const comprobante = ticket.numero || `ticket-${ticket.id}`;
      const clave = this.claveComprobante(comprobante);
      const existente = agrupadas.get(clave);
      if (existente) { existente.ticket = ticket; existente.cliente = ticket.cliente; return; }
      agrupadas.set(clave, { movimiento: { id: -(ticket.id || 0), fechaHora: ticket.fechaEmision, numeroComprobante: comprobante, categoriaMovimiento: 'VENTA' } as detalleCajaTipoContado, movimientos: [], montoCaja: this.cobradoEnOperacion(ticket), ticket, cliente: ticket.cliente });
    });
    const solicitudes = [...agrupadas.values()].map(venta => {
      const numero = this.numeroFactura(venta.movimiento);
      if (!this.esNumeroTicket(numero)) return of(venta);
      return this.ticketService.getByNumero(numero).pipe(
        switchMap(ticket => ticket.cliente ? of({ ...venta, ticket, cliente: ticket.cliente }) : !ticket.client ? of({ ...venta, ticket }) : this.clientService.obtenerClientePorId(ticket.client).pipe(
          map(cliente => ({ ...venta, ticket, cliente })),
          catchError(() => of({ ...venta, ticket }))
        )),
        catchError(() => of(venta))
      );
    });
    if (!solicitudes.length) { this.cargando = false; return; }
    forkJoin(solicitudes).subscribe(ventas => { this.ventas = ventas; this.cargando = false; });
  }

  get totalVentas(): number { return this.ventas.reduce((total, venta) => total + Number(venta.ticket?.total ?? venta.montoCaja), 0); }
  get totalGanancia(): number { return this.ventas.reduce((total, venta) => total + this.ganancia(venta.ticket), 0); }
  get totalFinanciado(): number { return this.ventas.reduce((total, venta) => total + this.financiadoEnOperacion(venta.ticket), 0); }
  get porcentajeGanancia(): number { return this.totalVentas ? this.totalGanancia * 100 / this.totalVentas : 0; }
  ganancia(ticket?: SaleCommon): number {
    const total = Number(ticket?.totalProfit);
    if (Number.isFinite(total)) return total;
    return (ticket?.ticketDetails || []).reduce((acumulado, item) => acumulado +
      (Number.isFinite(Number(item.totalProfit)) ? Number(item.totalProfit) : Number(item.unitProfit || 0) * Number(item.amount || 0)), 0);
  }
  nombreCliente(cliente?: Client): string { return cliente ? `${cliente.name || ''} ${cliente.lastName || ''}`.trim() || 'Cliente sin nombre' : 'Cliente no informado'; }
  fechaRegistro(venta: VentaEmitida): string | Date | undefined { return venta.ticket?.createdAt || venta.movimiento.fechaHora || venta.ticket?.fechaEmision; }
  esNegativo(valor: number): boolean { return valor < 0; }
  numeroFactura(movimiento: detalleCajaTipoContado): string { return movimiento.referenciaPago || String(movimiento.numeroComprobante || '').replace(/-\d{2}$/, ''); }
  pagosVisibles(venta: VentaEmitida): PagoVisible[] {
    const pagos = venta.ticket?.pagos;
    if (pagos?.length) return pagos.map(pago => this.pagoVisible(pago));
    return venta.movimientos.map(movimiento => ({ medio: this.etiquetaMedioPago(movimiento.medioPago), monto: Number(movimiento.monto || 0) }));
  }
  cobradoEnOperacion(ticket?: SaleCommon): number { return (ticket?.pagos || []).filter(p => String(p.medioPago) !== 'CUENTA_CORRIENTE').reduce((total, pago) => total + Number(pago.monto || 0), 0); }
  financiadoEnOperacion(ticket?: SaleCommon): number { return (ticket?.pagos || []).filter(p => String(p.medioPago) === 'CUENTA_CORRIENTE').reduce((total, pago) => total + Number(pago.monto || 0), 0); }
  private pagoVisible(pago: PagoTicketRequest): PagoVisible {
    return { medio: this.etiquetaMedioPago(pago.medioPago), monto: Number(pago.monto || 0) };
  }
  private etiquetaMedioPago(medio: unknown): string {
    const etiquetas: Record<string, string> = {
      EFECTIVO: 'Efectivo', TRANSFERENCIA: 'Transferencia', DEBITO: 'Débito', CREDITO: 'Crédito',
      MERCADO_PAGO: 'Mercado Pago', CHEQUE: 'Cheque', CUENTA_CORRIENTE: 'Cta. Cte.', OTRO: 'Otro',
    };
    return etiquetas[String(medio || '').toUpperCase()] || 'Pago';
  }
  verDetalle(venta: VentaEmitida): void {
    this.dialog.open(DetallesIngresosCajaPorFacturaComponent, { width: '900px', maxWidth: '96vw', data: { id: venta.movimiento.id, categoriaMovimiento: 'VENTA', numeroComprobante: this.numeroFactura(venta.movimiento), tipo: 'INGRESO' } });
  }
  reimprimir(venta: VentaEmitida): void {
    if (!venta.ticket?.id) return;
    this.dialog.open(ImptimirTicketComponent, { width: '560px', maxWidth: '96vw', disableClose: true,
      data: { tipo: 'VENTA', id: venta.ticket.id, numero: venta.ticket.numero } });
  }
  registrarDevolucion(venta: VentaEmitida): void { if (!venta.ticket?.id) return; this.dialog.open(ReturnPreviewDialogComponent,{width:'820px',maxWidth:'96vw',maxHeight:'92vh',data:{ticketId:venta.ticket.id}}).afterClosed().subscribe(result=>{if(result===true){ this.cajaService.notifyRefresh(); this.cajaService.getDetalleCajaContado().subscribe({next:movimientos=>this.cargarVentas(movimientos)}); }}); }
  cerrar(): void { this.dialogRef.close(); }
}
