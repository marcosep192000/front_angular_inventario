import { CommonModule } from '@angular/common';
import { Component, ElementRef, EventEmitter, Input, OnChanges, OnDestroy, Output, SimpleChanges, ViewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Subscription, catchError, finalize, map, of, switchMap, timer } from 'rxjs';
import { ToastrService } from 'ngx-toastr';
import { Product } from '../../../../interfaces/Product';
import { ProductItemBuy } from '../../../../interfaces/ProductItemBuy';
import { ProductSupplier } from '../../../../interfaces/product-supplier';
import { ProductService } from '../../../../services/product.service';
import { ProductSupplierService } from '../../../../services/product-supplier.service';
import { FormProductComponent } from '../../../crud-product/form-product/form-product.component';
import { LinkExistingProductDialogComponent } from '../link-existing-product-dialog/link-existing-product-dialog.component';
import { buildSupplierLineIdentity, supplierInvoiceErrorMessage } from '../supplier-invoice-loading.utils';
import { EditarLineaDialogComponent, DatosLinea } from './editar-linea-dialog.component';
import { cantidadBase, importesDesdeNeto, LineaFactura, opcionesIva } from './linea-factura';

@Component({
  selector: 'app-registrar-detalle-factura-proveedor',
  standalone: true,
  imports: [CommonModule, FormsModule, MatButtonModule, MatIconModule, MatTooltipModule],
  templateUrl: './registrar-detalle-factura-proveedor.component.html',
  styleUrl: './registrar-detalle-factura-proveedor.component.css'
})
export class RegistrarDetalleFacturaProveedorComponent implements OnChanges, OnDestroy {
  @Input() providerId: number | null = null;
  @Input() providerName = '';
  @Input() guardando = false;
  @Output() productosEmitidos = new EventEmitter<ProductItemBuy[]>();
  @Output() limpiarTotal = new EventEmitter<boolean>();
  @ViewChild('buscador') buscador?: ElementRef<HTMLInputElement>;
  @ViewChild('scrollDetalle') scrollDetalle?: ElementRef<HTMLElement>;

  products: LineaFactura[] = [];
  code = '';
  searching = false;
  resultados: Product[] = [];
  activo = -1;
  sinResultados = false;
  unknownSupplierCode = '';
  private busqueda?: Subscription;
  private abierto = false;
  private destruido = false;

  constructor(private productService: ProductService, private productSupplierService: ProductSupplierService,
    private toastr: ToastrService, private dialog: MatDialog) {}

  ngOnChanges(changes: SimpleChanges) {
    if (changes['providerId'] && !changes['providerId'].firstChange) this.limpiarBusqueda();
  }

  ngOnDestroy() {
    this.destruido = true;
    this.busqueda?.unsubscribe();
  }

  enfocar() {
    if (this.destruido) return;
    this.buscador?.nativeElement.focus();
    this.buscador?.nativeElement.select();
  }

  limpiarBusqueda() {
    this.busqueda?.unsubscribe();
    this.code = this.unknownSupplierCode = '';
    this.resultados = [];
    this.activo = -1;
    this.sinResultados = false;
  }

  escribir(valor: string) {
    this.limpiarBusqueda();
    this.code = valor;
    if (valor.trim().length >= 2) this.buscar(false);
  }

  teclado(event: KeyboardEvent) {
    if (event.isComposing) return;
    if (event.key === 'Enter') {
      event.preventDefault();
      event.stopPropagation();
      if (event.repeat || this.abierto) return;
      const producto = this.resultados[this.activo];
      if (producto) this.seleccionar(producto);
      else this.buscar(true);
    } else if (event.key === 'Escape') {
      this.limpiarBusqueda();
    } else if (this.resultados.length && ['ArrowDown', 'ArrowUp'].includes(event.key)) {
      event.preventDefault();
      const n = this.resultados.length;
      this.activo = event.key === 'ArrowDown' ? (this.activo + 1) % n : (this.activo <= 0 ? n - 1 : this.activo - 1);
      document.getElementById('opcion-compra-' + this.activo)?.scrollIntoView({ block: 'nearest' });
    }
  }

  buscar(confirmar = true) {
    const codigo = this.code.trim();
    if (!codigo || this.guardando || this.abierto) return;
    this.busqueda?.unsubscribe();
    this.searching = true;
    this.sinResultados = false;
    this.unknownSupplierCode = '';
    const proveedor = this.providerId;
    const consulta = confirmar && proveedor
      ? this.productSupplierService.search(proveedor, codigo).pipe(catchError(e => {
          if (e.status === 404 || e.error?.code === 'SUPPLIER_PRODUCT_NOT_FOUND') return of(null);
          throw e;
        }))
      : of(null);

    this.busqueda = timer(confirmar ? 0 : 250).pipe(
      switchMap(() => consulta),
      switchMap(relacion => {
        if (relacion?.found && relacion.productId) {
          return this.productService.findById(relacion.productId).pipe(
            map(producto => ({ lista: [producto], relacion, interno: null })));
        }
        // La consulta administrativa incluye productos que no tienen stock.
        const id = Number(codigo.replace(/^#/, ''));
        return this.productService.getProducts(0, 20, codigo).pipe(
          switchMap(page => {
            const lista: Product[] = page?.content ?? [];
            const barras = lista.find(p => p.barCode?.trim().toLowerCase() === codigo.toLowerCase());
            if (barras || !confirmar || !/^#?[1-9]\d*$/.test(codigo) || !Number.isSafeInteger(id)) {
              return of({ lista, relacion: null, interno: barras ?? null });
            }
            return this.productService.findById(id).pipe(
              map(interno => ({ lista, relacion: null, interno })),
              catchError(e => {
                if (e.status === 404 || e.status === 400) return of({ lista, relacion: null, interno: null });
                throw e;
              })
            );
          })
        );
      }),
      finalize(() => this.searching = false)
    ).subscribe({
      next: ({ lista, relacion, interno }) => {
        if (this.providerId !== proveedor) return;
        const exacto = relacion ? lista[0] : interno;
        if (confirmar && exacto) {
          this.seleccionar(exacto, relacion);
          return;
        }
        this.resultados = lista;
        this.activo = -1;
        this.sinResultados = confirmar && !lista.length;
        if (confirmar && proveedor && !relacion) this.unknownSupplierCode = codigo;
        if (confirmar && lista.length === 1 && lista[0].name.toLowerCase() === codigo.toLowerCase())
          this.seleccionar(lista[0]);
      },
      error: e => this.toastr.error(supplierInvoiceErrorMessage(e, 'No se pudo buscar el artículo.'))
    });
  }

  private mapProductToBuy(product: Product): ProductItemBuy {
    const data = product as any;
    return {
      id: Number(product.id), productId: Number(product.id), barCode: product.barCode ?? '',
      name: product.name, description: data.description ?? '', price: Number(product.price) || 0,
      availableStock: product.availableStock, minimumStock: product.minimumStock, variantStockManaged: product.variantStockManaged,
      stock: Number(product.availableStock) || 0, stockMin: Number(product.minimumStock) || 0,
      iva: Number(product.iva) || 0, quantity: 1, totalStock: Number(product.availableStock) || 0,
      precioTotal: 0,
      marca: product.marca?.id == null ? undefined : { id: product.marca.id, marca: product.marca.marca },
    };
  }


  seleccionar(product: Product, relacion: ProductSupplier | null = null, vincular = false) {
    if (!product?.id || this.guardando || this.abierto) return;
    this.busqueda?.unsubscribe();
    const item = this.mapProductToBuy(product);
    const codigo = relacion || vincular ? this.code.trim() : null;
    if (this.products.some(p => p.tipoLinea !== 'GASTO_SERVICIO' &&
        (p.id === item.id || (!!item.barCode && p.barCode === item.barCode)))) {
      this.toastr.info('Ya existe este producto en la lista.');
      this.enfocar();
      return;
    }
    const iva = opcionesIva.some(o => o.porcentaje === item.iva) ? item.iva : 21;
    this.abrirLinea({ ...item, ...buildSupplierLineIdentity(product.id, codigo, relacion, vincular),
      tipoLinea: 'PRODUCTO', iva, precioLista: item.price, expectedPurchasePrice: item.price,
      presentationId: null, variantId: null });
  }

  agregarServicio() {
    this.abrirLinea({ tipoLinea: 'GASTO_SERVICIO', id: 0, barCode: '', name: 'Gasto / servicio',
      price: 0, quantity: 1, iva: 21, availableStock: 0, minimumStock: 0, stock: 0, stockMin: 0,
      totalStock: 0, precioTotal: 0 });
  }

  vincularProductoExistente() {
    const codigo = this.unknownSupplierCode;
    if (!codigo || !this.providerId) return;
    this.dialog.open(LinkExistingProductDialogComponent, {
      width: '680px', maxWidth: '96vw', disableClose: true,
      data: { providerName: this.providerName || 'Proveedor seleccionado', supplierProductCode: codigo }
    }).afterClosed().subscribe((producto?: Product) => {
      if (producto?.id && this.code.trim() === codigo) this.seleccionar(producto, null, true);
      else this.enfocar();
    });
  }

  createProduct() {
    this.dialog.open(FormProductComponent, {
      disableClose: true, autoFocus: true, hasBackdrop: true, closeOnNavigation: false,
      data: { tipo: 'createProduct' }
    }).afterClosed().subscribe(() => this.enfocar());
  }

  editarLinea(index: number) {
    if (this.products[index]) this.abrirLinea(this.products[index], index);
  }

  private abrirLinea(original: LineaFactura, index?: number) {
    if (this.abierto || this.guardando || this.destruido) return;
    this.abierto = true;
    this.busqueda?.unsubscribe();
    this.resultados = [];
    this.activo = -1;
    this.sinResultados = false;
    this.unknownSupplierCode = '';
    const proveedor = this.providerId;
    const nueva = index == null;
    this.dialog.open<EditarLineaDialogComponent, DatosLinea, LineaFactura>(EditarLineaDialogComponent, {
      width: '780px', maxWidth: '96vw', maxHeight: '94dvh', restoreFocus: false,
      autoFocus: original.tipoLinea === 'GASTO_SERVICIO' ? '#descripcion-linea' : '#cantidad-linea',
      ariaLabelledBy: 'titulo-linea', data: { original, nueva }
    }).afterClosed().subscribe(linea => {
      this.abierto = false;
      if (this.destruido || this.guardando || proveedor !== this.providerId) return;
      if (linea && (nueva || this.products[index!] === original)) {
        this.products = nueva ? [...this.products, linea] : this.products.map((item, i) => i === index ? linea : item);
        this.limpiarBusqueda();
        this.actualizarEstadoLista();
        if (nueva) requestAnimationFrame(() => {
          const el = this.scrollDetalle?.nativeElement;
          if (el) el.scrollTop = el.scrollHeight;
        });
      }
      this.enfocar();
    });
  }

  recuperarLinea(linea: LineaFactura) {
    setTimeout(() => this.abrirLinea(linea));
  }

  actualizarCantidad(
    index: number,
    valor: number | string
  ): void {

    const cantidad = Number(valor);

    if (
      !Number.isFinite(cantidad) ||
      cantidad <= 0 ||
      index < 0 ||
      index >= this.products.length
    ) {

      return;

    }

    const producto = this.products[index];
    const precioNeto = Number(producto.price) || 0;
    const iva = Number(producto.iva) || 0;
    const importes = importesDesdeNeto(precioNeto, cantidad, iva);
    const ingreso = cantidadBase(cantidad, producto.conversionFactor);

    this.products = this.products.map((item, itemIndex) =>
      itemIndex === index
        ? {
            ...item,
            quantity: cantidad,
            baseQuantity: ingreso,
            totalStock: (Number(item.availableStock) || 0) + ingreso,
            ...importes
          }
        : item
    );

    this.actualizarEstadoLista();

  }


  cambiarCantidad(
    index: number,
    variacion: number
  ): void {

    const producto = this.products[index];

    if (!producto) {
      return;
    }

    this.actualizarCantidad(
      index,
      Math.max(0.001, (Number(producto.quantity) || 1) + variacion)
    );

  }

  eliminarProducto(index: number) {
    if (this.guardando || !this.products[index]) return;
    this.products = this.products.filter((_, i) => i !== index);
    this.actualizarEstadoLista();
    this.enfocar();
  }

  private actualizarEstadoLista() {
    this.productosEmitidos.emit([...this.products]);
    this.limpiarTotal.emit(this.products.length > 0);
  }

  resetListaProductos() {
    this.products = [];
    this.limpiarBusqueda();
    this.actualizarEstadoLista();
  }
}
