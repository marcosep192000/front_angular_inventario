import { orderStatusLabel, paymentMethodLabel, paymentStatusLabel } from './gastronomy-order-labels';

describe('gastronomy order labels', () => {
  it('uses commercial Spanish labels without changing technical values', () => {
    expect(orderStatusLabel('READY')).toBe('Lista');
    expect(paymentMethodLabel('PAY_AT_STORE')).toBe('Pago en el local');
    expect(paymentStatusLabel('PENDING')).toBe('Pendiente de pago');
  });

  it('keeps unknown server values visible instead of inferring a payment state', () => {
    expect(paymentStatusLabel('UNKNOWN')).toBe('UNKNOWN');
  });
});
