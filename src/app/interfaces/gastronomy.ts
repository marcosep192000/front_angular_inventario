export type GastronomySelectionType = 'SINGLE' | 'MULTIPLE';

export interface GastronomyOption {
  id: number;
  name: string;
  description?: string | null;
  priceAdjustment: number;
  sortOrder: number;
}

export interface GastronomyGroup {
  id: number;
  name: string;
  description?: string | null;
  selectionType: GastronomySelectionType;
  minSelections: number;
  maxSelections: number;
  required: boolean;
  sortOrder: number;
  options: GastronomyOption[];
}

export type GastronomyGroupPayload = Omit<GastronomyGroup, 'id' | 'options'>;
export type GastronomyOptionPayload = Omit<GastronomyOption, 'id'>;

export interface GastronomyTable {
  id: number;
  name: string;
  active: boolean;
  sortOrder: number;
  occupied: boolean;
  orderId: number | null;
  orderTotal: number | null;
}

export interface GastronomyTableRequest {
  name: string;
  active: boolean;
  sortOrder: number;
}

export type GastronomyConsumptionType = 'TABLE' | 'PICKUP' | 'DELIVERY';
export type GastronomyOrderOrigin = 'WEB' | 'LOCAL';
export type GastronomyPreparationStatus = 'NEW' | 'IN_PREPARATION' | 'READY' | 'CANCELLED';

export interface GastronomyKitchenModifier {
  optionGroupId: number;
  optionId: number;
  groupName: string;
  optionName: string;
  priceAdjustment: number;
}

export interface GastronomyKitchenItem {
  itemId: number;
  orderId: number;
  tableId: number | null;
  tableName: string | null;
  consumptionType: GastronomyConsumptionType;
  orderCreatedAt: string;
  kitchenSentAt: string;
  deliveredAt: string | null;
  productNameSnapshot: string;
  variantSnapshot: string | null;
  quantity: number;
  observation: string | null;
  modifiers: GastronomyKitchenModifier[];
  preparationStatus: GastronomyPreparationStatus;
  origin?: GastronomyOrderOrigin | null;
  cloudOrderId?: number | null;
  cloudPaymentMethod?: string | null;
  cloudOrderNumber?: string | null;
}

export interface GastronomyKitchenPreparationRequest {
  status: 'IN_PREPARATION' | 'READY';
}

export interface GastronomyOrderRequest {
  clientId: number | null;
  consumptionType: GastronomyConsumptionType;
  tableId: number | null;
  observation: string | null;
  customerName?: string | null;
  customerPhone?: string | null;
  deliveryAddress?: string | null;
  deliveryCity?: string | null;
  deliveryReference?: string | null;
  deliveryLatitude?: number | null;
  deliveryLongitude?: number | null;
  deliveryFee?: number | null;
}

export interface GastronomyOrderResponse {
  id: number;
  clientId: number | null;
  operatorId: number;
  createdAt: string;
  consumptionType: GastronomyConsumptionType;
  status: string;
  observation: string | null;
  cancellationReason: string | null;
  tableId: number | null;
  tableName: string | null;
  customerName?: string | null;
  customerPhone?: string | null;
  deliveryAddress?: string | null;
  deliveryCity?: string | null;
  deliveryReference?: string | null;
  deliveryLatitude?: number | null;
  deliveryLongitude?: number | null;
  deliveryFee?: number | null;
  origin?: GastronomyOrderOrigin | null;
  cloudOrderNumber?: string | null;
  cloudPaymentMethod?: string | null;
  cloudPaymentStatus?: string | null;
  total: number;
  items: GastronomyOrderItem[];
}

export interface GastronomyOrderItem {
  id: number;
  productId: number;
  productName: string;
  variantSnapshot: string | null;
  presentationId: number | null;
  presentationName: string | null;
  quantity: number;
  unitPrice: number;
  subtotal: number;
  observation: string | null;
  kitchenSentAt: string | null;
  preparationStatus: string;
  cancelled: boolean;
  cancellationReason: string | null;
  modifiers: GastronomyOrderItemModifier[];
}

export interface GastronomyOrderItemModifier {
  optionGroupId: number;
  optionId: number;
  groupName: string;
  optionName: string;
  priceAdjustment: number;
}

export interface GastronomyOrderItemRequest {
  productId: number | null;
  variantId: number | null;
  presentationId: number | null;
  inputUnitId: number | null;
  quantity: number | null;
  observation: string | null;
  optionIds: number[] | null;
}

export interface GastronomyCancellationRequest {
  reason: string;
}

export type GastronomyCheckoutDocument = 'FACTURA_A' | 'FACTURA_B' | 'FACTURA_C';
export type GastronomySaleCondition = 'CONTADO' | 'CTA_CTE';

export type DeliveryCashSettlementStatus = 'ASSIGNED' | 'CASH_COLLECTED_PENDING_REMITTANCE' | 'REMITTED';

export interface DeliveryCashSettlementView {
  id: number;
  cloudOrderId: number;
  gastronomyOrderId: number;
  ticketId: number | null;
  courierEmployeeId: number;
  courierName: string | null;
  status: DeliveryCashSettlementStatus;
  expectedAmount: number;
  collectedAmount: number | null;
  assignedAt: string;
  collectedAt: string | null;
  remittedAt: string | null;
  remittedByUserId: number | null;
}

export interface DeliveryCashDispatchRequest {
  courierEmployeeId: number;
  tipoDocumento: GastronomyCheckoutDocument;
  clientId: number;
}

export interface DeliveryCashCollectionRequest {
  amount: number;
}

export interface DeliveryCashRemittanceRequest {
  puntoCajaId: number;
}

export interface GastronomyOrderCheckoutRequest {
  tipoDocumento: GastronomyCheckoutDocument;
  clientId: number | null;
  condicionVenta: GastronomySaleCondition;
  medioPago: import('./pago-ticket').MedioPago;
  pagos: import('./pago-ticket').PagoTicketRequest[];
  ctaCte: number | null;
  puntoCajaId: number | null;
  modoFacturacion: 'INTERNA';
  sendPendingToKitchen?: boolean;
}

export interface GastronomyOrderCheckoutResponse {
  orderId: number;
  ticketId: number;
  orderStatus: string;
  total: number;
}
