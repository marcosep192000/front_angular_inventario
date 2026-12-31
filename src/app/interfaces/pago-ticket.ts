export type MedioPago =
  | 'EFECTIVO'
  | 'TRANSFERENCIA'
  | 'DEBITO'
  | 'CREDITO'
  | 'MERCADO_PAGO'
  | 'CHEQUE'
  | 'CUENTA_CORRIENTE'
  | 'OTRO';

export interface PagoTicketRequest {
  medioPago: MedioPago;
  monto: number;
  referencia?: string | null;
  datosCheque?: DatosChequeTercero | null;
}
export interface DatosChequeTercero { banco:string; numeroCheque:string; titularCheque:string; documentoEmisor?:string|null; responsableReclamoId?:number|null; importe:number; fechaEmision:string; fechaCobro:string; }

export interface PagoTicketResponse extends PagoTicketRequest {
  id: number;
}
