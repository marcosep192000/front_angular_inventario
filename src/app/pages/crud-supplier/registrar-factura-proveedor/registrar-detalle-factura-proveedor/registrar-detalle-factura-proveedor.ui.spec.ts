import { fakeAsync, tick } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { of } from 'rxjs';
import { ToastrService } from 'ngx-toastr';
import { ProductService } from '../../../../services/product.service';
import { ProductSupplierService } from '../../../../services/product-supplier.service';
import { RegistrarDetalleFacturaProveedorComponent } from './registrar-detalle-factura-proveedor.component';

describe('Carga rápida de factura de proveedor', () => {
  const producto = { id: 7, name: 'Cemento', barCode: '7791', price: 100, iva: 21, availableStock: 2 };
  const productos = jasmine.createSpyObj('ProductService', ['getProducts', 'findById']);
  const relaciones = jasmine.createSpyObj('ProductSupplierService', ['search']);
  const dialogo = jasmine.createSpyObj('MatDialog', ['open']);
  let detalle: RegistrarDetalleFacturaProveedorComponent;
  beforeEach(() => {
    detalle = new RegistrarDetalleFacturaProveedorComponent(productos as ProductService,
      relaciones as ProductSupplierService, jasmine.createSpyObj('ToastrService', ['info', 'error']) as ToastrService,
      dialogo as MatDialog);
    detalle.providerId = 3;
    productos.getProducts.and.returnValue(of({ content: [producto] }));
    productos.findById.and.returnValue(of(producto));
    relaciones.search.and.returnValue(of({ found: false }));
    dialogo.open.calls.reset();
    productos.findById.calls.reset();
    dialogo.open.and.callFake((_: unknown, config: any) => ({ afterClosed: () => of(config.data.original) }));
  });

  it('cancela sugerencias pendientes al escanear y no duplica el producto', fakeAsync(() => {
    detalle.escribir('Cem');
    detalle.escribir('7791');
    detalle.buscar();
    tick(300);
    expect(productos.findById).not.toHaveBeenCalled();
    expect(detalle.products.length).toBe(1);
    expect(detalle.code).toBe('');
    detalle.escribir('7791');
    detalle.buscar();
    tick(300);
    expect(dialogo.open).toHaveBeenCalledTimes(1);
    expect(detalle.products.length).toBe(1);
  }));

  it('conserva la identidad del proveedor y el código con ceros iniciales', fakeAsync(() => {
    relaciones.search.and.returnValue(of({ found: true, productId: 7, id: 45 }));
    detalle.escribir('0012');
    detalle.buscar();
    tick();
    expect(detalle.products[0].supplierProductCode).toBe('0012');
    expect(detalle.products[0].productSupplierId).toBe(45);
  }));

  it('cancelar no agrega líneas y eliminar por índice conserva el otro servicio', () => {
    detalle.agregarServicio();
    const primero = detalle.products[0];
    detalle.agregarServicio();
    detalle.eliminarProducto(1);
    expect(detalle.products).toEqual([primero]);
    dialogo.open.and.returnValue({ afterClosed: () => of(undefined) });
    detalle.agregarServicio();
    expect(detalle.products).toEqual([primero]);
  });
});
