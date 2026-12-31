export interface FacturasProveedor {

  id: number;

  idInvoice: string;

  dueDate: string;

  payDay: string | null;

  providerName: string;

  payamentStatus: boolean;

  tipoDeCuentaEnum: string | null;

  amount: number;

  saldoPendiente: number;

  montoTotal: number;

  montoTotalDecimal?: number;
  pagosAplicados?: number;
  creditoAplicado?: number;
  deudaNetaPendiente?: number;
  estadoCancelacion?: string;

  subtotalNeto?: number;

  ivaTotal?: number;

  impuestosTotal?: number;

  totalCalculado?: number;

  redondeo?: number;

  observacionRedondeo?: string | null;

  ajusteManualConfirmado?: boolean | null;

  ajusteManualUsuarioId?: number | null;

  ajusteManualClasificacion?: 'REDONDEO_MENOR' | 'MODERADA' | 'IMPORTANTE' | null;

  pagoList: any[];

  dateOfEntry: string;

}
