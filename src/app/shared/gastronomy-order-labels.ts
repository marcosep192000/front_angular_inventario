const ORDER_STATUS_LABELS: Record<string, string> = {
  OPEN: 'Abierta',
  IN_PREPARATION: 'En preparación',
  READY: 'Lista',
  CLOSED: 'Cerrada',
  CANCELLED: 'Cancelada',
  PENDING_REVIEW: 'Pendiente',
  REVIEW_REQUIRED: 'Requiere revisión',
  ACCEPTED: 'Aceptado',
  REJECTED: 'Rechazado',
  CONVERTED_TO_SALE: 'Venta generada',
  PREPARING: 'Preparando',
  READY_FOR_PICKUP: 'Listo para retirar',
  OUT_FOR_DELIVERY: 'En camino',
  PICKED_UP: 'Retirado',
  DELIVERED: 'Entregado',
};

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  PAY_AT_STORE: 'Pago en el local',
  PAY_IN_STORE: 'Pago en el local',
  MERCADO_PAGO: 'Mercado Pago',
  CURRENT_ACCOUNT: 'Cuenta corriente',
  CUENTA_CORRIENTE: 'Cuenta corriente',
  EFECTIVO: 'Efectivo',
  TRANSFERENCIA: 'Transferencia',
  TARJETA: 'Tarjeta',
};

const PAYMENT_STATUS_LABELS: Record<string, string> = {
  PENDING: 'Pendiente de pago',
  APPROVED: 'Aprobado',
  REJECTED: 'Rechazado',
  FAILED: 'Fallido',
  CANCELLED: 'Cancelado',
};

export function orderStatusLabel(value?: string | null): string {
  return value ? ORDER_STATUS_LABELS[value] ?? value : 'Sin estado';
}

export function paymentMethodLabel(value?: string | null): string {
  return value ? PAYMENT_METHOD_LABELS[value] ?? value : 'Sin método';
}

export function paymentStatusLabel(value?: string | null): string {
  return value ? PAYMENT_STATUS_LABELS[value] ?? value : 'Sin estado';
}
