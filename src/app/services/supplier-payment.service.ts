import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environments } from '../../environments/environments';

import { BuySupplier } from '../interfaces/buy-supplier';
import { FacturasProveedor } from '../interfaces/facturasProveedor';
import { ProductItemBuy } from '../interfaces/ProductItemBuy';
import { CuentaCorrienteProveedor } from '../interfaces/cuenta-corriente-proveedor';
import { ChequeProveedor } from '../interfaces/cheque-proveedor';
import { PagoContadoRequest } from '../interfaces/pago-contado-request';
import { PagoFacturaProveedor } from '../interfaces/pago-factura-proveedor';
import { SupplierCreditApplicationHistory, SupplierCreditApplicationRequest, SupplierCreditApplicationTargetHistory, SupplierCreditBalance, SupplierReturn, SupplierReturnRequest, SupplierReturnableDetail } from '../interfaces/supplier-return';

export interface ChequeProveedorEstadoRequest {
  motivo: 'SIN_FONDOS' | 'DEFECTO_FORMAL' | 'CUENTA_CERRADA' | 'ORDEN_NO_PAGAR' | 'OTRO';
  observacion?: string | null;
  fechaEfectiva?: string | null;
}

@Injectable({
  providedIn: 'root',
})
export class SupplierPaymentService {
  private readonly base = environments.baseURL;

  constructor(private http: HttpClient) {}

  // =========================================================
  // FACTURA PROVEEDOR
  // =========================================================

  createPaymentSupplier(buySupplier: BuySupplier): Observable<BuySupplier> {
    return this.http.post<BuySupplier>(
      `${this.base}invoice-provider/new-invoice-provider`,
      buySupplier,
    );
  }

  // =========================================================
  // FACTURAS DEL PROVEEDOR
  // =========================================================

  getAllFacturasProveedor(id: number): Observable<FacturasProveedor[]> {
    return this.http.get<FacturasProveedor[]>(
      `${this.base}provider/invoice-provider-all/${id}`,
    );
  }

  // =========================================================
  // DETALLE DE FACTURA
  // =========================================================

  getFacturaDetalle(id: number): Observable<ProductItemBuy[]> {
    return this.http.get<ProductItemBuy[]>(
      `${this.base}invoice-provider/details/${id}`,
    );
  }
  getReturnableDetails(id:number):Observable<SupplierReturnableDetail[]>{return this.http.get<SupplierReturnableDetail[]>(`${this.base}invoice-provider/${id}/returnable-details`);}
  registerReturn(id:number,request:SupplierReturnRequest):Observable<SupplierReturn>{return this.http.post<SupplierReturn>(`${this.base}invoice-provider/${id}/returns`,request);}
  getSupplierReturns(providerId:number):Observable<SupplierReturn[]>{return this.http.get<SupplierReturn[]>(`${this.base}provider/${providerId}/returns`);}
  getSupplierCredits(providerId:number):Observable<SupplierCreditBalance[]>{return this.http.get<SupplierCreditBalance[]>(`${this.base}provider/${providerId}/credits`);}
  applySupplierCredit(returnId:number,request:SupplierCreditApplicationRequest):Observable<unknown>{return this.http.post(`${this.base}supplier-returns/${returnId}/applications`,request);}
  getSupplierCreditApplications(returnId:number):Observable<SupplierCreditApplicationHistory[]>{return this.http.get<SupplierCreditApplicationHistory[]>(`${this.base}supplier-returns/${returnId}/applications`);}
  getTargetInvoiceCreditApplications(invoiceId:number):Observable<SupplierCreditApplicationTargetHistory[]>{return this.http.get<SupplierCreditApplicationTargetHistory[]>(`${this.base}supplier-returns/invoice/${invoiceId}/applications`);}

  // =========================================================
  // CUENTA CORRIENTE
  // =========================================================

  getCuentaCorrienteProveedor(
    idProveedor: number,
  ): Observable<CuentaCorrienteProveedor> {
    return this.http.get<CuentaCorrienteProveedor>(
      `${this.base}provider/${idProveedor}/cuenta-corriente`,
    );
  }

  // =========================================================
  // CUENTA CORRIENTE POR FECHA
  // =========================================================

  getCuentaCorrienteProveedorPorFecha(
    idProveedor: number,
    desde: string,
    hasta: string,
  ): Observable<CuentaCorrienteProveedor> {
    const params = new HttpParams().set('desde', desde).set('hasta', hasta);

    return this.http.get<CuentaCorrienteProveedor>(
      `${this.base}provider/${idProveedor}/cuenta-corriente`,
      { params },
    );
  }

  // =========================================================
  // CHEQUES PENDIENTES
  // =========================================================

  getChequesPendientesProveedor(
    proveedorId: number,
  ): Observable<ChequeProveedor[]> {
    return this.http.get<ChequeProveedor[]>(
      `${this.base}cheques/proveedor/${proveedorId}/pendientes`,
    );
  }

  getChequesProveedor(proveedorId: number): Observable<ChequeProveedor[]> {
    return this.http.get<ChequeProveedor[]>(`${this.base}cheques/proveedor/${proveedorId}`);
  }

  // =========================================================
  // COBRAR CHEQUE
  // =========================================================

  cobrarCheque(
    facturaId: number,
    idCheque: number,
  ): Observable<ChequeProveedor> {
    return this.http.post<ChequeProveedor>(
      `${this.base}invoice-provider/${facturaId}/cheques/${idCheque}/cobrar`,
      {},
    );
  }

  getChequesCobradosProveedor(
    proveedorId: number,
  ): Observable<ChequeProveedor[]> {
    return this.http.get<ChequeProveedor[]>(
      `${this.base}cheques/proveedor/${proveedorId}/cobrados`,
    );
  }

  getChequesRechazadosProveedor(
    proveedorId: number,
  ): Observable<ChequeProveedor[]> {
    return this.http.get<ChequeProveedor[]>(
      `${this.base}cheques/proveedor/${proveedorId}/rechazados`,
    );
  }

  // =========================================================
  // RECHAZAR CHEQUE
  // =========================================================

  rechazarCheque(
    facturaId: number,
    idCheque: number,
    request: ChequeProveedorEstadoRequest,
  ): Observable<ChequeProveedor> {
    return this.http.post<ChequeProveedor>(
      `${this.base}invoice-provider/${facturaId}/cheques/${idCheque}/rechazar`,
      request,
    );
  }

  anularCheque(facturaId: number, idCheque: number, request: ChequeProveedorEstadoRequest): Observable<ChequeProveedor> {
    return this.http.post<ChequeProveedor>(`${this.base}invoice-provider/${facturaId}/cheques/${idCheque}/anular`, request);
  }

  // =========================================================
  // REGISTRAR PAGO A PROVEEDOR
  // =========================================================

  registrarPagoProveedor(request: PagoContadoRequest): Observable<any> {
    return this.http.post<any>(`${this.base}invoice-provider/pagos`, request);
  }




  getPagosFacturaProveedor(
  facturaId: number
): Observable<PagoFacturaProveedor[]> {

  return this.http.get<PagoFacturaProveedor[]>(
    `${this.base}provider/invoice-provider/${facturaId}/pagos`
  );
}
}
