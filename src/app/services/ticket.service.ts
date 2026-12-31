import { Injectable } from '@angular/core';
import { environments } from '../../environments/environments';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { SaleCommon } from '../interfaces/sale-common';

export interface TicketReturnPreview { ticketId:number; numero:string; clientId:number; tipoDocumento:string; clientName:string; fiscalStatus:string|null; eligible:boolean; reason:string|null; pendingDebt:number; maxDebtReduction:number; lines:{detailId:number;productId:number;presentationId:number|null;variantId:number|null;productName:string;presentation:string|null;variant:string|null;soldQuantity:number;returnedQuantity:number;remainingQuantity:number;originalUnitPrice:number;maximumAmount:number;compositePromotionName?:string|null;compositePromotionGroup?:string|null;compositePromotionPriceShare?:number|null}[]; refunds:{medioPago:string;originallyPaid:number;alreadyRefunded:number;availableToRefund:number}[]; }

@Injectable({
  providedIn: 'root'
})
export class TicketService {
 private  baseUrl = environments.baseURL;

 constructor(private http: HttpClient){

    }

  getByNumero(numero: string): Observable<SaleCommon> {
    return this.http.get<any>(
      `${this.baseUrl}ticket/numero/${encodeURIComponent(numero)}`
    ).pipe(
      map(response => this.normalizarTicket(response)),
    );
  }

  facturasCajaEmisionActual(puntoCajaId?: number): Observable<SaleCommon[]> {
    const params = puntoCajaId == null ? undefined : new HttpParams().set('puntoCajaId', String(puntoCajaId));
    return this.http.get<SaleCommon[]>(`${this.baseUrl}ticket/caja-emision/actual`, { params });
  }

  facturasCajaEmision(cajaId: number): Observable<SaleCommon[]> {
    return this.http.get<SaleCommon[]>(`${this.baseUrl}ticket/caja-emision/${cajaId}`);
  }

  obtenerTipoDocumentoSugerido(clienteId: number): Observable<'FACTURA_A' | 'FACTURA_B' | 'FACTURA_C'> {
    return this.http.get<'FACTURA_A' | 'FACTURA_B' | 'FACTURA_C'>(`${this.baseUrl}ticket/tipo-documento-sugerido/${clienteId}`);
  }

  returnPreview(ticketId:number): Observable<TicketReturnPreview> { return this.http.get<TicketReturnPreview>(`${this.baseUrl}ticket/${ticketId}/return-preview`); }

  private normalizarTicket(response: any): SaleCommon {
    const ticket = response?.ticket ?? response?.data ?? response;
    const candidatos = [
      ticket?.ticketDetails,
      ticket?.details,
      ticket?.detalles,
      ticket?.detalleTickets,
      ticket?.ticketDetail,
      ticket?.items,
      response?.ticketDetails,
      response?.details,
    ];

    const detalles = candidatos.find(Array.isArray) ??
      candidatos.find(candidato => Array.isArray(candidato?.content))?.content ??
      candidatos.find(candidato => Array.isArray(candidato?.items))?.items ??
      [];

    return {
      ...ticket,
      cliente: ticket?.cliente ?? response?.cliente,
      ticketDetails: detalles.map((detalle: any) => ({
        ...detalle,
        productName: detalle.productName ?? detalle.nombreProducto ?? detalle.product?.name ?? detalle.producto?.name ?? detalle.producto?.nombre ?? 'Producto sin nombre',
        amount: Number(detalle.quantity ?? detalle.amount ?? detalle.cantidad ?? 0),
        quantity: Number(detalle.quantity ?? detalle.amount ?? detalle.cantidad ?? 0),
        baseQuantity: Number(detalle.baseQuantity ?? detalle.quantity ?? detalle.amount ?? 0),
        salePrice: Number(detalle.unitPriceAmount ?? detalle.salePrice ?? detalle.price ?? detalle.precio ?? detalle.precioUnitario ?? 0),
        subTotal: Number(detalle.subTotal ?? detalle.subtotal ?? detalle.importe ?? detalle.total ?? 0),
      })),
      pagos: ticket?.pagos ?? response?.pagos ?? [],
    } as SaleCommon;
  }
  
}
