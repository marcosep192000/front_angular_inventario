import { ImporteArgentinoDirective } from '../importe-argentino.directive';
import { CommonModule } from '@angular/common';
import { Component, Inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ProductPresentation } from '../../../../interfaces/inventory';
import { InventoryService } from '../../../../services/inventory.service';
import { calcularLinea, cantidadBase, descuentoDetectado, descuentoValido, LineaFactura,
  opcionesIva, presentacionesCompra, redondear } from './linea-factura';

export interface DatosLinea { original: LineaFactura; nueva: boolean; }

@Component({
  standalone: true,
  imports: [ImporteArgentinoDirective, CommonModule, FormsModule, MatDialogModule, MatButtonModule, MatIconModule, MatTooltipModule],
  templateUrl: './editar-linea-dialog.component.html',
  styleUrl: './editar-linea-dialog.component.css'
})
export class EditarLineaDialogComponent {
  readonly original = this.data.original;
  readonly opcionesIva = opcionesIva;
  readonly servicio = this.original.tipoLinea === 'GASTO_SERVICIO';
  readonly titulo = this.servicio
    ? (this.data.nueva ? 'Agregar gasto o servicio' : 'Editar gasto o servicio')
    : (this.data.nueva ? 'Agregar producto' : 'Editar producto');
  readonly tocados = new Set<unknown>();
  intentoConfirmar = false;
  readonly usaCodigo = !this.servicio && !!(this.original.supplierProductCode ||
    this.original.productSupplierId || this.original.linkExistingProduct);
  precio = this.original.precioLista ?? this.original.price;
  cantidad = this.original.quantity;
  iva = this.original.iva;
  incluyeIva = !!this.original.precioIncluyeIva;
  descripcion = this.original.description ?? '';
  codigo = this.original.supplierProductCode ?? '';
  descuentos = (this.original.descuentos ?? []).map(d => ({ ...d })).sort((a, b) => a.orden - b.orden);
  presentacionId = Number(this.original.presentationId) || 0;
  presentaciones: ProductPresentation[] = [];
  unidad = this.original.unitSymbol || 'un';
  nombreUnidad = 'Unidad';
  cargando = false;
  falloCarga = false;

  constructor(
    @Inject(MAT_DIALOG_DATA) readonly data: DatosLinea,
    private ref: MatDialogRef<EditarLineaDialogComponent, LineaFactura>,
    inventory: InventoryService
  ) {
    if (this.servicio) return;
    this.cargando = true;
    inventory.getSaleConfiguration(this.original.productId ?? this.original.id).pipe(takeUntilDestroyed()).subscribe({
      next: config => {
        if (this.data.nueva) {
          this.original.availableStock = config.availableStock;
          this.original.minimumStock = config.minimumStock;
          this.original.stock = config.availableStock;
        }
        this.presentaciones = presentacionesCompra(config.presentations ?? []);
        this.unidad = config.unit?.symbol || this.unidad;
        this.nombreUnidad = config.unit?.name || this.nombreUnidad;
        this.cargando = false;
      },
      error: () => { this.cargando = false; this.falloCarga = true; }
    });
  }

  get presentacion() {
    return this.presentaciones.find(p => Number(p.id) === this.presentacionId);
  }

  cambiarPresentacion(id: number) {
    this.presentacionId = id;
    const precio = this.presentacion?.purchasePrice;
    if (precio != null && precio > 0) this.precio = Number(precio);
  }

  get ingreso() {
    return cantidadBase(this.cantidad, this.presentacion?.conversionFactor);
  }

  agregarDescuento() {
    const orden = this.descuentos.length + 1;
    this.descuentos.push({ orden, porcentaje: 0, descripcion: '' });
  }

  get descuentosOrdenados() {
    return this.descuentos.map((d, i) => ({
      orden: i + 1, porcentaje: redondear(d.porcentaje),
      descripcion: d.descripcion?.trim() || 'Descuento ' + (i + 1)
    }));
  }

  get resumen() {
    return calcularLinea(Number(this.precio), Number(this.cantidad), this.iva,
      this.incluyeIva, this.descuentosOrdenados);
  }

  private validar(soloVisibles: boolean): string {
    const mostrar = (campo: unknown) => !soloVisibles || this.intentoConfirmar || this.tocados.has(campo);
    if (mostrar('precio') && (!Number.isFinite(this.precio) || this.precio <= 0 || redondear(this.precio, 4) !== this.precio))
      return 'Indicá un precio mayor a cero con hasta 4 decimales.';
    if (mostrar('cantidad') && (!Number.isFinite(this.cantidad) || this.cantidad <= 0 || redondear(this.cantidad, 6) !== this.cantidad))
      return 'Indicá una cantidad mayor a cero con hasta 6 decimales.';
    if (mostrar('descripcion') && this.servicio && !this.descripcion.trim()) return 'Indicá la descripción del gasto o servicio.';
    if (mostrar('codigo') && this.usaCodigo && this.original.supplierProductCode && !this.codigo.trim()) return 'Indicá el código de proveedor.';
    if (mostrar('iva') && !this.opcionesIva.some(o => o.porcentaje === this.iva)) return 'Seleccioná una alícuota de IVA.';
    if (this.descuentos.some(d => mostrar(d) && (!descuentoValido(d.porcentaje) || !descuentoValido(redondear(d.porcentaje)))))
      return 'Cada descuento debe estar entre 0,01% y 100%.';
    if (!this.servicio && !this.cargando && mostrar('presentacion') && this.presentacionId && !this.presentacion)
      return 'La presentación original no está disponible. Revisá la presentación antes de guardar.';
    if (!this.servicio && !this.cargando && mostrar('cantidad') && !(this.ingreso > 0)) return 'Revisá la cantidad de ingreso.';
    return '';
  }

  get error() { return this.validar(false); }
  get errorVisible() { return this.validar(true); }

  guardar() {
    this.intentoConfirmar = true;
    if (this.cargando || this.error) return;
    const { precioNeto, subtotalNeto, importeIva, precioTotal } = this.resumen;
    const linea: LineaFactura = {
      ...this.original, precioLista: this.precio,
      description: this.descripcion === (this.original.description ?? '') ? this.original.description : this.descripcion.trim(),
      precioIncluyeIva: this.incluyeIva, iva: this.iva,
      tipoIva: this.opcionesIva.find(o => o.porcentaje === this.iva)!.tipo,
      descuentos: this.descuentosOrdenados, quantity: this.cantidad,
      price: precioNeto, precioNeto, subtotalNeto, importeIva, precioTotal
    };
    if (this.servicio) {
      linea.totalStock = 0;
      linea.baseQuantity = undefined;
      linea.presentationId = null;
    } else {
      const p = this.presentacion;
      const esperado = p?.purchasePrice ?? (this.presentacionId === Number(this.original.presentationId)
        ? this.original.expectedPurchasePrice : null);
      if (this.usaCodigo) linea.supplierProductCode = this.codigo.trim() || null;
      linea.presentationId = p?.id ?? null;
      linea.presentationName = p?.name ?? this.nombreUnidad;
      linea.unitSymbol = this.unidad;
      linea.conversionFactor = Number(p?.conversionFactor) || 1;
      linea.baseQuantity = this.ingreso;
      linea.totalStock = (Number(linea.availableStock) || 0) + this.ingreso;
      linea.expectedPurchasePrice = esperado ?? null;
      linea.detectedDiscountPercent = descuentoDetectado(Number(esperado), redondear(precioNeto));
    }
    this.ref.close(linea);
  }
}
