import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environments } from '../../environments/environments';
import { DeliveryCashSettlementView } from '../interfaces/gastronomy';
import { GastronomyService } from './gastronomy.service';

describe('GastronomyService delivery cash', () => {
  let service: GastronomyService;
  let http: HttpTestingController;
  const base = `${environments.baseURL}gastronomy/delivery-cash-settlements`;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [HttpClientTestingModule] });
    service = TestBed.inject(GastronomyService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('reads the stable settlement view by CloudOrder', () => {
    const view: DeliveryCashSettlementView = { id: 12, cloudOrderId: 44, gastronomyOrderId: 55, ticketId: 66, courierEmployeeId: 77, courierName: 'Ada Cadete', status: 'ASSIGNED', expectedAmount: 6619.08, collectedAmount: null, assignedAt: '2026-10-08T10:00:00Z', collectedAt: null, remittedAt: null, remittedByUserId: null };
    service.getDeliveryCashSettlementByCloudOrder(44).subscribe(result => expect(result).toEqual(view));
    const request = http.expectOne(`${base}/cloud-orders/44`);
    expect(request.request.method).toBe('GET');
    request.flush(view);
  });

  it('posts the exact dispatch body once', () => {
    const body = { courierEmployeeId: 77, tipoDocumento: 'FACTURA_C' as const, clientId: 9 };
    service.dispatchDeliveryCash(44, body).subscribe();
    const request = http.expectOne(`${base}/cloud-orders/44/dispatch`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual(body);
    request.flush({ id: 12 });
  });

  it('posts the exact collection body once and propagates HTTP errors', () => {
    const body = { amount: 6619.08 };
    let status = 0;
    service.collectDeliveryCash(12, body).subscribe({ error: error => status = error.status });
    const request = http.expectOne(`${base}/12/collect`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual(body);
    request.flush({ message: 'Cobro inválido' }, { status: 409, statusText: 'Conflict' });
    expect(status).toBe(409);
  });

  it('posts the exact remittance body once', () => {
    const body = { puntoCajaId: 3 };
    service.remitDeliveryCash(12, body).subscribe();
    const request = http.expectOne(`${base}/12/remit`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual(body);
    request.flush({ id: 12 });
  });
});
