import { calcularLinea, cantidadBase, descuentoValido } from './linea-factura';
import { ImpuestosFacturaComponent } from '../impuestos-factura/impuestos-factura.component';
import { SimpleChange } from '@angular/core';

describe('Edición de líneas de proveedor', () => {
  const descuentos = [10, 5].map((porcentaje, i) => ({ porcentaje, descripcion: '', orden: i + 1 }));

  it('quita el IVA incluido una vez y aplica descuentos sucesivos', () => {
    expect(calcularLinea(242, 2, 21, true, descuentos)).toEqual({
      precioNeto: 171, descuentoTotal: 58, subtotalNeto: 342, importeIva: 71.82, precioTotal: 413.82
    });
    expect(calcularLinea(200, 2, 21, false, descuentos)).toEqual(calcularLinea(242, 2, 21, true, descuentos));
  });

  it('redondea el IVA de medio centavo sobre el subtotal', () => {
    const linea = calcularLinea(110.5, 2, 10.5, true, descuentos);
    expect(linea.importeIva).toBe(17.96);
    expect(linea.precioTotal).toBe(188.96);
  });

  it('convierte la presentación y valida descuentos', () => {
    expect(cantidadBase(2.5, 12)).toBe(30);
    expect(cantidadBase(0.125)).toBe(0.125);
    expect(descuentoValido(0)).toBeFalse();
    expect(descuentoValido(101)).toBeFalse();
  });

  it('conserva percepciones informadas y recalcula las porcentuales', () => {
    const impuestos = new ImpuestosFacturaComponent();
    impuestos.baseImponible = 100;
    for (const importe of [12.34, null]) {
      impuestos.nuevoTipo = 'PERCEPCION_IVA';
      impuestos.nuevoImporte = importe;
      impuestos.nuevoPorcentaje = 3;
      impuestos.agregarImpuesto();
    }
    impuestos.baseImponible = 200;
    impuestos.ngOnChanges({ baseImponible: new SimpleChange(100, 200, false) });
    expect(impuestos.impuestos.map(i => i.importe)).toEqual([12.34, 6]);
  });
});
