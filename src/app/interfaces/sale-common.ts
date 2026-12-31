import { Client } from './Client';

export interface TicketDetail {
  id?: number;

  amount: number;
  quantity?: number;
  baseQuantity?: number;
  presentationId?: number | null;
  inputUnitId?: number | null;
  variantId?: number | null;
  unitSnapshot?: string | null;
  presentationSnapshot?: string | null;
  variantSnapshot?: string | null;
  unitPriceAmount?: number | null;

  price: number;

  idProduct?: number | null;

  tipoLinea?: 'PRODUCTO' | 'SERVICIO';
  tipoIva?: import('./tipo-iva').TipoIva | null;

  productName: string;

  barCode: string;

  description?: string | null;

  salePrice: number;

  marca: string;

  iva: number;
  netoGravado?: number | null;
  importeNeto?: number | null;
  importeIva?: number | null;

  subTotal: number;

  unitProfit?: number | null;

  totalProfit?: number | null;
  descuentoTipo?: 'PORCENTAJE' | 'IMPORTE_FIJO' | null;
  descuentoValor?: number | null;
  descuentoImporte?: number | null;
  importeFinal?: number | null;
  originalUnitPriceAmount?: number | null;
  descuentoOrigen?: 'MANUAL' | 'PROMOCION' | null;
  promocionDescripcion?: string | null;
  promocionSoloEfectivo?: boolean | null;
  compositePromotionRequestId?: number | null;
  compositePromotionId?: number | null;
  compositePromotionName?: string | null;
  compositePromotionGroup?: string | null;
  compositePromotionPriceShare?: number | null;
  compositePromotionCostSnapshot?: number | null;

  gastronomySelections?: TicketDetailGastronomySelection[];
}

export interface TicketDetailGastronomySelection {
  cloudGroupId?: number | null;
  cloudOptionId?: number | null;
  groupName: string;
  optionName: string;
  priceAdjustment: number;
}

export interface Marca {
  id: number;
  marca: string;
}

import { PagoTicketRequest, PagoTicketResponse } from './pago-ticket';
import { FiscalAuthorizationStatus, ModoFacturacion } from './arca';

export interface SaleCommon {
  totalComercial?: number;
  totalGarantias?: number;
  totalACobrar?: number;
  envases?: { borrowerId: number | null; reference: string | null; phone: string | null; exchanges: { typeId: number; emptyReturned: number }[]; guarantees?: { typeId: number; quantity: number; unitAmount: number }[] } | null;
  requestId?: string;
  quoteFingerprint?: string;
  descuentoTotal?: number;
  detalles?: TicketQuoteLineDetail[];
  descuentoGlobalTipo?: 'PORCENTAJE' | 'IMPORTE_FIJO' | null;
  descuentoGlobalValor?: number | null;
  descuentoGlobalImporte?: number | null;
  usuarioVentaId?: number | null;
  usuarioVentaNombre?: string | null;
  createdAt?: string | Date | null;
  descuentoAutorizadoPorId?: number | null;
  descuentoAutorizadoPorNombre?: string | null;
  descuentoAutorizadoEn?: string | Date | null;
  puntoCajaId?: number | null;
  modoFacturacion?: ModoFacturacion;
  fiscalStatus?: FiscalAuthorizationStatus;
  originalTicketId?: number | null;
  fiscalDocument?: import('./arca').ArcaFiscalDocumentResponse | null;

  // =========================================================
  // IDENTIFICACIÓN
  // =========================================================

  id?: number;

  tipoDocumento:
    | 'FACTURA_A'
    | 'FACTURA_B'
    | 'FACTURA_C'
    | 'PRESUPUESTO'
    | 'REMITO'
    | 'NOTA_CREDITO_A'
    | 'NOTA_CREDITO_B'
    | 'NOTA_CREDITO_C'
    | 'NOTA_DEBITO_A'
    | 'NOTA_DEBITO_B'
    | 'NOTA_DEBITO_C'
    | string;

  numero?: string;
  number?: string;
  numeroComprobante?: string;
  state?: string;

  // =========================================================
  // CLIENTE
  // =========================================================

  client: number;
  cliente?: Client;

  ctaCte: number | null;

  // =========================================================
  // CONDICIÓN DE VENTA
  // =========================================================

  condicionVenta: 'CONTADO' | 'CTA_CTE' | string;

  // =========================================================
  // MEDIO DE PAGO
  // =========================================================

  medioPago?: string | null;

  pagos?: PagoTicketRequest[];

  // =========================================================
  // OBSERVACIÓN
  // =========================================================

  observation: string;

  // =========================================================
  // IMPORTES
  // =========================================================

  subTotal: number;

  total: number;
  netoGravado?: number;
  ivaTotal?: number;
  importeExento?: number;
  importeNoGravado?: number;
  desgloseIva?: DesgloseIva[];

  // =========================================================
  // DETALLES
  // =========================================================

  ticketDetails: TicketDetail[];

  // =========================================================
  // CAMPOS OPCIONALES DE RESPUESTA
  // =========================================================

  estado?: string;

  fechaEmision?: string | Date;

  ticketVto?: string | Date;

  totalCost?: number;

  totalProfit?: number;

  saldoPendiente?: number;

  pagosRegistrados?: PagoTicketResponse[];
  returnTrace?: { status: 'SIN_DEVOLUCIONES' | 'DEVOLUCION_PARCIAL' | 'DEVUELTA_TOTALMENTE'; originalAmount: number; returnedAmount: number; remainingAmount: number; original?: { id: number; number: string }; creditNotes: { id: number; number: string; date: string; amount: number; billingMode: string; fiscalStatus: string | null; refunds: PagoTicketResponse[] }[] };
}

/** Importes fiscales por renglón devueltos exclusivamente por la cotización. */
export interface TicketQuoteLineDetail {
  indice: number;
  importeOriginal: number;
  descuento: number;
  importeFinal: number;
  compositePromotionRequestId?: number | null;
  descuentoOrigen?: 'MANUAL' | 'PROMOCION' | null;
}

/** Desglose fiscal exacto devuelto por la cotización del servidor. */
export interface DesgloseIva {
  tipoIva: import('./tipo-iva').TipoIva;
  codigoArca: number | null;
  porcentajeIva: number;
  netoGravado: number;
  importeIva: number;
}
