import { TotalSaleComponent } from './total-sale.component';

describe('TotalSaleComponent monetary payments', () => {
  function component(totalPrice = 1000.49, disponible = 2000) {
    const dialogRef = { close: jasmine.createSpy('close') };
    const dialog = { open: jasmine.createSpy('open') };
    const toastr = { error: jasmine.createSpy('error'), info: jasmine.createSpy('info') };
    const data = { client: 1, totalPrice, tipoDocumento: 'FACTURA_B', cuentaCorriente: { habilitada: true, disponible } };
    const instance = new TotalSaleComponent(data, dialogRef as any, dialog as any, toastr as any);
    instance.ngOnInit();
    return { instance, dialogRef };
  }

  it('acepta pago exacto y conserva payload compatible con backend', () => {
    const { instance, dialogRef } = component();
    expect(instance.puedeConfirmar).toBeTrue();
    instance.confirmar();
    expect(dialogRef.close).toHaveBeenCalledWith({ pagos: [{ medioPago: 'EFECTIVO', monto: 1000.49, referencia: null, datosCheque: null }], totalPrice: 1000.49 });
  });

  it('serializa transferencia sin datos de cheque', () => {
    const { instance, dialogRef } = component();
    instance.pagos = [{ medioPago: 'TRANSFERENCIA', monto: 1000.49, referencia: 'TRX-1' }];
    instance.confirmar();
    expect(dialogRef.close).toHaveBeenCalledWith({ pagos: [{ medioPago: 'TRANSFERENCIA', monto: 1000.49, referencia: 'TRX-1', datosCheque: null }], totalPrice: 1000.49 });
  });

  it('acepta pago mixto y calcula el restante sin error binario', () => {
    const { instance, dialogRef } = component();
    instance.pagos = [
      { medioPago: 'EFECTIVO', monto: 500, referencia: null },
      { medioPago: 'TRANSFERENCIA', monto: 500.49, referencia: 'TRX-1' },
    ];
    expect(instance.totalIngresado).toBe(1000.49);
    expect(instance.restante).toBe(0);
    expect(instance.puedeConfirmar).toBeTrue();
    instance.confirmar();
    expect(dialogRef.close).toHaveBeenCalledWith({ pagos: [
      { medioPago: 'EFECTIVO', monto: 500, referencia: null, datosCheque: null },
      { medioPago: 'TRANSFERENCIA', monto: 500.49, referencia: 'TRX-1', datosCheque: null },
    ], totalPrice: 1000.49 });
  });

  it('conserva datos estructurados para cheque', () => {
    const { instance, dialogRef } = component();
    const datosCheque = { banco: 'Banco', numeroCheque: '123', titularCheque: 'Titular', documentoEmisor: '20-1', responsableReclamoId: 9, importe: 1000.49, fechaEmision: '2026-12-01', fechaCobro: '2026-12-10' };
    instance.pagos = [{ medioPago: 'CHEQUE', monto: 1000.49, referencia: null, datosCheque }];
    expect(instance.puedeConfirmar).toBeTrue();
    instance.confirmar();
    expect(dialogRef.close).toHaveBeenCalledWith({ pagos: [{ medioPago: 'CHEQUE', monto: 1000.49, referencia: null, datosCheque }], totalPrice: 1000.49 });
  });

  it('rechaza pago insuficiente, excedente y negativo', () => {
    const { instance } = component();
    instance.pagos = [{ medioPago: 'EFECTIVO', monto: 1000, referencia: null }];
    expect(instance.puedeConfirmar).toBeFalse();
    instance.pagos = [{ medioPago: 'EFECTIVO', monto: 1000.5, referencia: null }];
    expect(instance.puedeConfirmar).toBeFalse();
    instance.pagos = [{ medioPago: 'EFECTIVO', monto: -1000.49, referencia: null }];
    expect(instance.puedeConfirmar).toBeFalse();
  });

  it('valida cuenta corriente en centavos exactos', () => {
    const { instance } = component(1000.49, 1000.48);
    instance.pagos = [{ medioPago: 'CUENTA_CORRIENTE', monto: 1000.49, referencia: null }];
    expect(instance.cuentaCorrienteInvalida).toBeTrue();
    instance.data.cuentaCorriente!.disponible = 1000.49;
    expect(instance.cuentaCorrienteInvalida).toBeFalse();
    expect(instance.puedeConfirmar).toBeTrue();
  });
});
