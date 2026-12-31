import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environments } from '../../environments/environments';

export interface Banco { id:number; nombre:string; activo:boolean; }
export interface CuentaBancaria { id:number; bancoId:number; banco:string; titular:string; tipo:string; numeroCuenta:string; cbu?:string; alias?:string; moneda:string; saldoInicial:number; fechaSaldoInicial:string; activo:boolean; saldoActual:number; }
export interface MovimientoBancario { id:number; fecha:string; importe:number; tipo:string; concepto:string; observacion?:string; chequeId?:number; origenCheque?:'PROPIO'|'TERCERO'|'NO_DETERMINADO'; }
export interface ChequeConsulta { id:number; numeroCheque:string; banco:string; titularCheque:string; monto:number; fechaEmision:string; fechaCobro:string; fechaPago?:string; estado:'PENDIENTE'|'COBRADO'|'RECHAZADO'|'ANULADO'; proveedorNombre?:string; observacion?:string; }
export interface Chequera { id:number; descripcion:string; numeroInicial:string; numeroFinal:string; activa:boolean; fechaRegistro:string; }
export interface ChequeraNumero { id:number; numero:string; estado:'UTILIZADO'|'ANULADO'; motivo?:string; fechaEvento:string; liberadoEn?:string; motivoLiberacion?:string; }
export interface ChequeTercero { id:number; clienteId:number; clienteNombre:string; banco:string; numeroCheque:string; titularCheque:string; documentoEmisor?:string; responsableReclamoId?:number; responsableReclamoNombre?:string; monto:number; fechaEmision:string; fechaCobro:string; observacion?:string; referenciaOrigen?:string; estado:'DISPONIBLE'|'ENTREGADO_A_PROVEEDOR'|'DEPOSITADO'|'COBRADO'|'RECHAZADO'; providerId?:number; providerName?:string; invoiceProviderId?:number; invoiceNumber?:string; pagoProveedorId?:number; reclamoId?:number; reclamoEstado?:string; cuentaBancariaDepositoId?:number; cuentaBancariaDepositoNombre?:string; fechaDeposito?:string; referenciaDeposito?:string; fechaAcreditacion?:string; movimientoBancarioId?:number; }
export interface DepositarChequeTerceroRequest { cuentaBancariaId:number; fechaDeposito:string; referencia?:string; requestId:string; }
export interface AcreditarChequeTerceroRequest { fechaAcreditacion:string; requestId:string; }
@Injectable({providedIn:'root'}) export class BancoService {
 private base=environments.baseURL+'bancos'; private chequeBase=environments.baseURL+'cheques'; constructor(private http:HttpClient){}
 bancos(){return this.http.get<Banco[]>(this.base);} cuentas(){return this.http.get<CuentaBancaria[]>(this.base+'/cuentas');}
 crearBanco(nombre:string){return this.http.post<Banco>(this.base,{nombre});}
 cheques(){return this.http.get<ChequeConsulta[]>(this.chequeBase);}
 chequesTerceros(){return this.http.get<ChequeTercero[]>(environments.baseURL+'cheques-terceros');}
 registrarChequeTercero(data:object){return this.http.post<ChequeTercero>(environments.baseURL+'cheques-terceros',data);}
 rechazarChequeTercero(id:number,data:object){return this.http.post<ChequeTercero>(`${environments.baseURL}cheques-terceros/${id}/rechazos`,data);}
 depositarChequeTercero(id:number,data:DepositarChequeTerceroRequest){return this.http.post<ChequeTercero>(`${environments.baseURL}cheques-terceros/${id}/depositos`,data);}
 acreditarChequeTercero(id:number,data:AcreditarChequeTerceroRequest){return this.http.post<ChequeTercero>(`${environments.baseURL}cheques-terceros/${id}/acreditaciones`,data);}
 crear(data:Partial<CuentaBancaria>){return this.http.post<CuentaBancaria>(this.base+'/cuentas',data);} editar(id:number,data:Partial<CuentaBancaria>){return this.http.put<CuentaBancaria>(`${this.base}/cuentas/${id}`,data);} desactivar(id:number){return this.http.patch<void>(`${this.base}/cuentas/${id}/desactivar`,{});}
 movimientos(id:number){return this.http.get<MovimientoBancario[]>(`${this.base}/cuentas/${id}/movimientos`);} registrar(id:number,data:object){return this.http.post<MovimientoBancario>(`${this.base}/cuentas/${id}/movimientos`,data);}
 chequeras(cuentaId:number){return this.http.get<Chequera[]>(`${environments.baseURL}chequeras/cuenta/${cuentaId}`);} crearChequera(data:object){return this.http.post<Chequera>(`${environments.baseURL}chequeras`,data);}
 desactivarChequera(id:number){return this.http.patch<void>(`${environments.baseURL}chequeras/${id}/desactivar`,{});} siguienteChequera(id:number){return this.http.get<{numero:string}>(`${environments.baseURL}chequeras/${id}/siguiente`);}
 utilizarChequera(id:number,data:object){return this.http.post<ChequeraNumero>(`${environments.baseURL}chequeras/${id}/utilizaciones`,data);} anularChequera(id:number,data:object){return this.http.post<ChequeraNumero>(`${environments.baseURL}chequeras/${id}/anulaciones`,data);}
 liberarChequera(chequeraId:number,eventoId:number,motivo:string){return this.http.post<ChequeraNumero>(`${environments.baseURL}chequeras/${chequeraId}/eventos/${eventoId}/liberaciones`,{motivo});}
 historialChequera(id:number){return this.http.get<ChequeraNumero[]>(`${environments.baseURL}chequeras/${id}/historial`);}
}
