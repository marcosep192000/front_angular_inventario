import { PagosCtaCteComponent } from './pagos-cta-cte.component';

describe('PagosCtaCteComponent monetary payments', () => {
  function component() {
    const dialogRef = { close: jasmine.createSpy('close') };
    const service = { obtenerFacturasPendientes: jasmine.createSpy(), registrarCobro: jasmine.createSpy(), obtenerHistorialCobros: jasmine.createSpy() };
    const toastr = { warning: jasmine.createSpy('warning'), error: jasmine.createSpy('error'), success: jasmine.createSpy('success') };
    const clients = { getClients: jasmine.createSpy('getClients') };
    const dialog = { open: jasmine.createSpy('open') };
    return { instance: new PagosCtaCteComponent({ idCliente: 1 }, dialogRef as any, service as any, toastr as any, clients as any, dialog as any), toastr };
  }

  it('admite múltiples pagos exactos sin residuos binarios', () => {
    const { instance } = component();
    instance.facturas = [{ id: 8, client: 1, ctaCte: 2, tipo: 'FACTURA_B', total: 4000, saldoPendiente: 1000.49, fechaEmision: '2026-11-13' }];
    instance.actualizarAplicacion(instance.facturas[0], 1000.49);
    instance.pagos = [{ medioPago: 'EFECTIVO', monto: 500, referencia: null }, { medioPago: 'TRANSFERENCIA', monto: 500.49, referencia: 'TRX' }];
    expect(instance.totalAplicado).toBe(1000.49);
    expect(instance.totalPagos).toBe(1000.49);
    expect(instance.importesCuadrados).toBeTrue();
    expect(instance.puedeConfirmar).toBeTrue();
  });

  it('rechaza aplicación superior, negativa o con más de dos decimales', () => {
    const { instance, toastr } = component();
    const factura = { id: 8, client: 1, ctaCte: 2, tipo: 'FACTURA_B', total: 4000, saldoPendiente: 1000.49, fechaEmision: '2026-11-13' };
    instance.actualizarAplicacion(factura, 1000.5);
    expect(instance.montosAplicados[8]).toBe(1000.49);
    instance.actualizarAplicacion(factura, -1);
    expect(instance.montosAplicados[8]).toBe(0);
    instance.actualizarAplicacion(factura, 1.001);
    expect(instance.montosAplicados[8]).toBe(0);
    expect(toastr.warning).toHaveBeenCalled();
  });
});
