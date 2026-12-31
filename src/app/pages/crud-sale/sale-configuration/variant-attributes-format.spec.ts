import { formatVariantAttributes } from './sale-configuration.utils';
import { NewSaleComponent } from '../new-sale/new-sale.component';

describe('presentación de atributos de variante', () => {
  it('muestra clave y valor sin JSON crudo', () => {
    expect(formatVariantAttributes({ TALLE: 'm', COLOR: 'rojo' }))
      .toBe('Talle: M · Color: rojo');
  });

  it('conserva clave, valor y cantidad en el carrito', () => {
    const sale: any = Object.create(NewSaleComponent.prototype);
    sale.products = [];
    sale.descuentosLinea = new Map();
    sale.toastr = jasmine.createSpyObj('toast', ['warning']);
    sale.agregarProductoConfigurado(
      { id: 1, name: 'Producto', availableStock: 2 },
      { availableStock: 2, variantStockManaged: true, variants: [{ id: 7, active: true, stock: 2, attributes: { TALLE: 'm', COLOR: 'rojo' } }], presentations: [], allowedUnits: [] },
      { quantity: 1, baseQuantity: 1, conversionFactor: 1, available: 2, inputUnitId: 1, presentationId: null, variantId: 7, unitPrice: 10, displayQuantity: '1 un' },
    );
    const product = sale.products[0];
    expect(`${product.variantLabel} · ${product.displayQuantity}`).toBe('Talle: M · Color: rojo · 1 un');
    expect(product.variantLabel).not.toBe('m · rojo');
  });
});
