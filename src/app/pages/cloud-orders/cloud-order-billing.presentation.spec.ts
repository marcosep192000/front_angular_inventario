import { billingLabel } from './cloud-orders.component';

describe('Cloud order billing presentation', () => {
  it('identifies an invoiced order only with successful conversion and its ticket', () => {
    expect(billingLabel('SUCCESS', 125)).toBe('Facturado · Ticket #125');
  });

  it('does not confuse pending or failed conversion with invoicing', () => {
    expect(billingLabel('PENDING', 125)).toBe('Pendiente de facturación');
    expect(billingLabel('FAILED', 125)).toBe('Facturación rechazada');
  });
});
