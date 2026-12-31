import { CommonModule } from '@angular/common';
import { Component, Inject, OnInit } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import {
  MAT_DIALOG_DATA,
  MatDialogModule,
  MatDialogRef
} from '@angular/material/dialog';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import { TicketService } from '../../../services/ticket.service';
import { MovimientoCajaService } from '../../../services/movimiento-caja.service';
import { ClientService } from '../../../services/client.service';
import { ComprobanteService } from '../../../services/comprobante.service';
import { ToastrService } from 'ngx-toastr';

import { SaleCommon, TicketDetail } from '../../../interfaces/sale-common';
import { MovimientoDetalle } from '../../../interfaces/movimiento-detalle';
import { Client } from '../../../interfaces/Client';

interface GrupoDetalleVenta {
  combo: boolean;
  nombre?: string;
  detalles: TicketDetail[];
}

@Component({
  selector: 'app-detalles-ingresos-caja-por-factura',
  standalone: true,
  imports: [
    CommonModule,
    MatDialogModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule
  ],
  templateUrl: './detalles-ingresos-caja-por-factura.component.html',
  styleUrl: './detalles-ingresos-caja-por-factura.component.css'
})
export class DetallesIngresosCajaPorFacturaComponent implements OnInit {

  cargando = true;

  ticket?: SaleCommon;
  cliente?: Client;

  movimiento?: MovimientoDetalle;


  constructor(

    @Inject(MAT_DIALOG_DATA)
    public data: any,

    private ticketService: TicketService,

    private movimientoService: MovimientoCajaService,
    private clientService: ClientService,
    private comprobanteService: ComprobanteService,
    private toastr: ToastrService,

    private dialogRef:
      MatDialogRef<DetallesIngresosCajaPorFacturaComponent>

  ) {}


  ngOnInit(): void {
    if (this.esMovimientoBancario) {
      this.cargando = false;
      return;
    }

    if (this.esNumeroTicket(this.data.referenciaPago || this.data.numeroComprobante)) {
      this.data.numeroComprobante = this.data.referenciaPago || this.data.numeroComprobante;
      this.cargarVenta();
    } else {
      this.cargarMovimiento();
    }
  }

  private esNumeroTicket(value: unknown): boolean {
    return /^(FA|FB|FC|NCA|NCB|NCC|NDA|NDB|NDC)\b/i.test(String(value || '').trim());
  }


  private cargarVenta(): void {

    this.ticketService
      .getByNumero(this.data.numeroComprobante)
      .subscribe({

        next: resp => {

          this.ticket = resp;
          this.cliente = resp.cliente;
          if (!this.cliente && resp.client) this.clientService.obtenerClientePorId(resp.client).subscribe({ next: cliente => this.cliente = cliente });
          this.cargando = false;

        },

        error: err => {

          console.error(
            'Error al cargar la venta:',
            err
          );

          // Si el movimiento no corresponde a un ticket, mantenemos el
          // comportamiento anterior y cargamos su detalle de caja.
          this.cargarMovimiento();

        }

      });

  }


  private cargarMovimiento(): void {

    this.movimientoService
      .getDetalle(this.data.id)
      .subscribe({

        next: resp => {

          this.movimiento = resp;

          this.cargando = false;

        },

        error: err => {

          console.error(
            'Error al cargar el movimiento:',
            err
          );

          this.cargando = false;

        }

      });

  }


  get esVenta(): boolean {

    return this.ticket != null;

  }


  get esMovimiento(): boolean {

    return this.movimiento != null;

  }

  get esMovimientoBancario(): boolean {
    return this.data?.detalleBancario != null;
  }

  get detallesVenta(): TicketDetail[] { return this.ticket?.ticketDetails ?? []; }
  get gruposDetalleVenta(): GrupoDetalleVenta[] {
    const grupos = new Map<string, GrupoDetalleVenta>();
    this.detallesVenta.forEach((detalle, indice) => {
      const grupo = detalle.compositePromotionGroup;
      const clave = grupo ? `combo:${grupo}` : `linea:${indice}`;
      const existente = grupos.get(clave);
      if (existente) {
        existente.detalles.push(detalle);
        return;
      }
      grupos.set(clave, {
        combo: Boolean(grupo),
        nombre: detalle.compositePromotionName || undefined,
        detalles: [detalle],
      });
    });
    return [...grupos.values()];
  }
  get tieneDescuentoGlobal(): boolean { return Number(this.ticket?.descuentoGlobalImporte ?? 0) > 0; }
  get tieneDescuentosLinea(): boolean { return !this.tieneDescuentoGlobal && this.detallesVenta.some(detalle => this.descuentoLinea(detalle) > 0); }
  precioOriginal(detalle: TicketDetail): number { return Number(detalle.originalUnitPriceAmount ?? detalle.unitPriceAmount ?? detalle.salePrice ?? 0); }
  importeFinal(detalle: TicketDetail): number { return Number(detalle.importeFinal ?? detalle.subTotal ?? 0); }
  descuentoLinea(detalle: TicketDetail): number { return Number(detalle.descuentoImporte ?? 0); }
  etiquetaDescuento(detalle: TicketDetail): string { const valor = detalle.descuentoTipo === 'PORCENTAJE' ? `${detalle.descuentoValor}%` : (detalle.descuentoValor ?? 0).toLocaleString('es-AR', { style: 'currency', currency: 'ARS' }); const origen = detalle.descuentoOrigen === 'PROMOCION' ? 'Promoción' : 'Descuento'; return `${origen} ${valor}${detalle.descuentoOrigen === 'PROMOCION' && detalle.promocionDescripcion ? ` · ${detalle.promocionDescripcion}` : ''}`; }
  get subtotalOriginal(): number { return this.detallesVenta.reduce((total, detalle) => total + this.precioOriginal(detalle) * Number(detalle.quantity ?? detalle.amount ?? 0), 0); }
  get descuentosAplicados(): number { return this.tieneDescuentoGlobal ? Number(this.ticket?.descuentoGlobalImporte ?? 0) : this.detallesVenta.reduce((total, detalle) => total + this.descuentoLinea(detalle), 0); }
  get etiquetaDescuentoGlobal(): string { return this.ticket?.descuentoGlobalTipo === 'PORCENTAJE' ? `${this.ticket?.descuentoGlobalValor}%` : Number(this.ticket?.descuentoGlobalValor ?? 0).toLocaleString('es-AR', { style: 'currency', currency: 'ARS' }); }
  subtotalGrupo(grupo: GrupoDetalleVenta): number { return grupo.detalles.reduce((total, detalle) => total + this.precioOriginal(detalle) * Number(detalle.quantity ?? detalle.amount ?? 0), 0); }
  descuentoGrupo(grupo: GrupoDetalleVenta): number { return grupo.detalles.reduce((total, detalle) => total + this.descuentoLinea(detalle), 0); }
  totalGrupo(grupo: GrupoDetalleVenta): number { return grupo.detalles.reduce((total, detalle) => total + this.importeFinal(detalle), 0); }
  esInterno(): boolean { return this.ticket?.modoFacturacion === 'INTERNA'; }
  tituloComprobante(): string { return this.esInterno() ? 'Comprobante interno' : 'Comprobante fiscal'; }

  detallePresentacion(detalle: TicketDetail): string {
    return [detalle.presentationSnapshot, detalle.variantSnapshot]
      .filter(Boolean)
      .join(' · ');
  }

  cantidadDetalle(detalle: TicketDetail): string {
    const cantidad = Number(detalle.quantity ?? detalle.amount ?? 0);
    const valor = new Intl.NumberFormat('es-AR', {
      maximumFractionDigits: 6,
    }).format(cantidad);
    return `${valor}${detalle.unitSnapshot ? ` ${detalle.unitSnapshot}` : ''}`;
  }

  etiquetaFiscal(detalle: TicketDetail): string {
    const tipo = detalle.tipoIva;
    if (tipo === 'EXENTO') return 'Exento';
    if (tipo === 'NO_GRAVADO') return 'No gravado';
    if (tipo === 'NO_ALCANZADO') return 'No alcanzado';
    if (tipo === 'IVA_0') return 'IVA 0%';
    const porcentaje: Record<string, string> = { IVA_2_5: 'IVA 2,5%', IVA_5: 'IVA 5%', IVA_10_5: 'IVA 10,5%', IVA_21: 'IVA 21%', IVA_27: 'IVA 27%' };
    return porcentaje[tipo || ''] || `IVA ${detalle.iva ?? 0}%`;
  }

  estadoDevolucion(): string {
    if (this.ticket?.returnTrace?.original) return 'Nota de crédito aplicada';
    const estado = this.ticket?.returnTrace?.status;
    return estado === 'DEVUELTA_TOTALMENTE' ? 'Devuelta totalmente' : estado === 'DEVOLUCION_PARCIAL' ? 'Devolución parcial' : 'Sin devoluciones';
  }

  verComprobante(numero?: string): void {
    if (!numero) return;
    this.cargando = true;
    this.ticket = undefined;
    this.data.numeroComprobante = numero;
    this.cargarVenta();
  }

  vistaPrevia(): void {
    const ticketId = this.ticket?.id;
    if (!ticketId) return;
    const ventana = window.open('', '_blank');
    if (!ventana) {
      this.toastr.warning('El navegador bloqueó la ventana de vista previa.');
      return;
    }
    this.comprobanteService.vistaPreviaVenta(ticketId).subscribe({
      next: blob => {
        if (!blob || blob.size === 0) {
          ventana.close();
          this.toastr.error('No se pudo descargar la vista previa del comprobante.');
          return;
        }
        const url = URL.createObjectURL(blob);
        ventana.location.href = url;
        setTimeout(() => URL.revokeObjectURL(url), 60000);
      },
      error: () => {
        ventana.close();
        this.toastr.error('No se pudo descargar la vista previa del comprobante.');
      },
    });
  }


  cerrar(): void {

    this.dialogRef.close();

  }

}
