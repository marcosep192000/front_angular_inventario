export interface ChequeProveedor {
  id: number;
  facturaId: number;
  proveedor: {
    id: number;
    name: string;
    cuit: string;
  };
  banco: string;
  monto: number;
  numeroCheque: string;
  titularCheque: string;
  quienEntrego: string;
  nombreEntrega: string;
  fechaEmision: string;
  fechaCobro: string;
  estado: string;
  origen?: 'PROPIO' | 'TERCERO' | 'NO_DETERMINADO';
  observacion?: string;
  motivoRechazo?: 'SIN_FONDOS' | 'DEFECTO_FORMAL' | 'CUENTA_CERRADA' | 'ORDEN_NO_PAGAR' | 'OTRO';
  observacionRechazo?: string;
  fechaRechazo?: string;
  motivoAnulacion?: 'SIN_FONDOS' | 'DEFECTO_FORMAL' | 'CUENTA_CERRADA' | 'ORDEN_NO_PAGAR' | 'OTRO';
  observacionAnulacion?: string;
  fechaAnulacion?: string;
  fechaPago?: string;
}
