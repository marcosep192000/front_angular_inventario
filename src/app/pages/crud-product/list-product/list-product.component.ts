import { EnvasesService } from '../../envases/envases.service';
import { stockStatus } from './product-stock.utils';
import { Component, ElementRef, OnInit, ViewChild } from '@angular/core';
import { FormGroup, FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import {
  MatPaginator,
  MatPaginatorModule,
  PageEvent,
} from '@angular/material/paginator';
import { MatTableDataSource, MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { CommonModule } from '@angular/common';
import { MatMenuModule } from '@angular/material/menu';

import { ProductService } from '../../../services/product.service';
import { Product } from '../../../interfaces/Product';
import { EMPTY, Subject } from 'rxjs';
import { catchError, debounceTime, distinctUntilChanged, filter, map, switchMap, tap } from 'rxjs/operators';
import { FormProductComponent } from '../form-product/form-product.component';
import { DialogGenericComponent } from '../../../shared/genericsComponents/dialog-generic/dialog-generic.component';
import { IconComponent } from '../../../shared/dasboard/icon/icon.component';
import { AddExcelListProductComponent } from '../add-excel-list-product/add-excel-list-product.component';
import { BuscarProductoPorProveedorComponent } from '../buscar-producto-por-proveedor/buscar-producto-por-proveedor.component';
import { DialogRef } from '@angular/cdk/dialog';
import { LicenseService } from '../../../services/license.service';
import { ToastrService } from 'ngx-toastr';
import { InventoryConfigComponent } from '../inventory-config/inventory-config.component';
import { ProviderProductImportDialogComponent } from '../provider-product-import/provider-product-import-dialog.component';

@Component({
  selector: 'app-list-product',
  standalone: true,
  imports: [
    CommonModule,
    MatTableModule,
    MatPaginatorModule,
    MatButtonModule,
    FormsModule,
    MatFormFieldModule,
    MatIconModule,
    MatDialogModule,
    MatInputModule,
    MatTooltipModule,
    IconComponent,
    MatMenuModule,
  ],
  templateUrl: './list-product.component.html',
  styleUrl: './list-product.component.css',
})
export class ListProductComponent implements OnInit {
  exporting = false;
  loading = false;
  /** Texto editable; se limpia tras un escaneo sin perder el filtro aplicado. */
  searchValue = '';
  /** Criterio aplicado al backend; se conserva para paginar el resultado escaneado. */
  searchTerm = '';
  private searchSubject = new Subject<{ value: string; revision: number }>();
  private searchRevision = 0;
  private loadRevision = 0;

  form!: FormGroup;
  pageSize = 10;
  pageIndex = 0;
  totalElements = 0;
  displayedColumns: string[] = [
    'barCode',
    'name',
    'provider',
    'salePrice',
    'stock',
    'fechaUltimaActualizacion',
    'Opciones',
  ];

  dataSource = new MatTableDataSource<Product>([]);

  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild('buscadorProducto') buscadorProducto?: ElementRef<HTMLInputElement>;

  constructor(
    readonly envases: EnvasesService,
    private productService: ProductService,
    public dialog: MatDialog,
    public license: LicenseService,
    private toastr: ToastrService,
  ) {}

  async configurarEnvases(product: {id:number;name:string}) {
    if (!this.envases.admin || !this.envases.activo()) return;
    const { EnvasesDialog } = await import('../../envases/envases-dialog.component');
    this.dialog.open(EnvasesDialog, {width:'600px',maxWidth:'95vw',maxHeight:'94dvh',autoFocus:false,
      data:{mode:'Envases del producto',product}});
  }

  ngOnInit(): void {
    this.getProducts(0, this.pageSize);

    this.searchSubject
      .pipe(
        map((request) => ({ ...request, value: request.value.trim().replace(/\s+/g, ' ') })),
        debounceTime(400),
        distinctUntilChanged((previous, current) => previous.value === current.value),
        filter((request) => request.revision === this.searchRevision),
        tap((request) => {
          this.searchTerm = request.value;
          this.pageIndex = 0;
        }),
        switchMap((request) => {
          const loadRevision = ++this.loadRevision;
          return this.productService.getProducts(0, this.pageSize, request.value).pipe(
            map((res) => ({ res, loadRevision })),
            catchError((err) => {
            console.error('Error al buscar productos', err);
            return EMPTY;
            }),
          );
        }),
      )
      .subscribe(({ res, loadRevision }) => {
        if (loadRevision !== this.loadRevision) return;
        this.dataSource.data = res.content;
        this.totalElements = res.totalElements;
        this.pageIndex = 0;
      });
  }
  applyFilter(event: Event): void {
    const input = event.target as HTMLInputElement;
    const value = input.value.trim().toLowerCase();

    // ⚠️ IMPORTANTE: con paginación BACKEND
    // acá deberías llamar al backend
    this.getProducts(0, this.pageSize /*, value */);
  }

  // ============================
  // 📦 CARGA CON PAGINACIÓN BACKEND
  // ============================
  getProducts(page: number = 0, size: number = 10, search: string = ''): void {
    const loadRevision = ++this.loadRevision;
    this.loading = true;
    this.productService.getProducts(page, size, search).subscribe({
      next: (res) => {
        if (loadRevision !== this.loadRevision) return;
        this.dataSource.data = res.content;
        this.totalElements = res.totalElements;
        this.pageIndex = page;
        this.loading = false;
      },
      error: (err) => {
        if (loadRevision !== this.loadRevision) return;
        this.loading = false;
        console.error('Error al cargar productos', err);
      },
    });
  }

  onPageChange(event: PageEvent): void {
    this.pageSize = event.pageSize;
    this.pageIndex = event.pageIndex;

    this.getProducts(this.pageIndex, this.pageSize, this.searchTerm);
  }

  // ============================
  // ➕ CREAR
  // ============================
  createProduct(): void {
    if (this.limiteProductosAlcanzado) {
      this.toastr.warning(
        'Alcanzaste el límite de productos permitido por tu plan.',
      );
      return;
    }
    const dialogRef = this.dialog.open(FormProductComponent, {
      disableClose: true,
      autoFocus: true,
      hasBackdrop: true,
      data: { tipo: 'createProduct' },
    });

    dialogRef.afterClosed().subscribe((result) => {
      if (result?.saved)
        this.getProducts(this.paginator.pageIndex, this.paginator.pageSize);
    });
  }

  // ============================
  // ✏️ EDITAR
  // ============================
  updateProduct(id: number): void {
    const dialogRef = this.dialog.open(FormProductComponent, {
      disableClose: true,
      autoFocus: true,
      hasBackdrop: true,
      data: {
        tipo: 'updateProduct',
        updateProduct: id,
      },
    });

    dialogRef.afterClosed().subscribe((result) => {
      if (result?.saved)
        this.getProducts(this.paginator.pageIndex, this.paginator.pageSize);
    });
  }

  configureInventory(product: Product): void {
    if (!product.id) return;
    this.dialog
      .open(InventoryConfigComponent, {
        width: '90vw',
        maxWidth: '1200px',
        autoFocus: false,
        disableClose: true,
        data: {
          productId: product.id,
          productName: product.name,
          availableStock: Number(product.availableStock),
          minimumStock: Number(product.minimumStock),
        },
      })
      .afterClosed()
      .subscribe((result) => {
        if (result?.changed)
          this.getProducts(this.pageIndex, this.pageSize, this.searchTerm);
      });
  }

  // ============================
  // 📥 IMPORTAR EXCEL
  // ============================
  addExcelListProduct(): void {
    const dialogRef = this.dialog.open(AddExcelListProductComponent, {
      autoFocus: true,
      hasBackdrop: true,
    });

    dialogRef.afterClosed().subscribe(() => {
      this.getProducts(this.paginator.pageIndex, this.paginator.pageSize);
    });
  }

  importProviderProducts(): void {
    this.dialog.open(ProviderProductImportDialogComponent, {
      width: '1160px', maxWidth: '98vw', maxHeight: '95vh', autoFocus: false, disableClose: true,
    }).afterClosed().subscribe((result) => {
      if (result?.imported) this.getProducts(0, this.pageSize, this.searchTerm);
    });
  }

  // ============================
  // 🔍 ACCIONES
  // ============================
  accionesProduct(): void {
    const dialogRef = this.dialog.open(BuscarProductoPorProveedorComponent, {
      autoFocus: true,
      hasBackdrop: true,
      width: '1180px',
      maxWidth: '96vw',
      maxHeight: '92vh',
      panelClass: 'dialogo-precios-productos',
    });
    dialogRef.afterClosed().subscribe((result) => {
      if (result === true) {
        this.getProducts(this.pageIndex, this.pageSize, this.searchTerm);
      }
    });
  }
  // ============================
  // 🗑️ ELIMINAR
  // ============================
  deleteProduct(id: number): void {
    const dialogRef = this.dialog.open(DialogGenericComponent, {
      disableClose: true,
      autoFocus: true,
      hasBackdrop: true,
      data: {
        state: 'Eliminar',
        icon: 'delete',
        message: `¿Estás seguro de eliminar el producto con ID ${id}?`,
      },
    });

    dialogRef.afterClosed().subscribe((result) => {
      if (result === true) {
        this.productService.delete(id).subscribe(() => {
          this.getProducts(this.paginator.pageIndex, this.paginator.pageSize);
        });
      }
    });
  }

  onSearchChange(value: string): void {
    this.searchValue = value;
    this.filterValue = value;
    this.searchSubject.next({ value, revision: ++this.searchRevision });
  }

  onSearchEnter(event: Event): void {
    event.preventDefault();
    const barcode = this.searchValue.trim();
    if (!barcode) {
      this.focusSearchInput();
      return;
    }

    // Invalida el debounce pendiente mientras el lector físico escribe el código.
    ++this.searchRevision;
    this.searchTerm = barcode;
    this.pageIndex = 0;
    const loadRevision = ++this.loadRevision;
    this.loading = true;
    this.productService.getProducts(0, this.pageSize, barcode).subscribe({
      next: (res) => {
        if (loadRevision !== this.loadRevision) return;
        this.dataSource.data = res.content;
        this.totalElements = res.totalElements;
        this.pageIndex = 0;
        this.loading = false;
        if (!res.totalElements) this.toastr.warning(`No se encontró un producto para el código ${barcode}.`);
      },
      error: (err) => {
        if (loadRevision !== this.loadRevision) return;
        this.loading = false;
        console.error('Error al buscar producto por código de barras', err);
        this.toastr.error('No se pudo buscar el producto escaneado. Intentá nuevamente.');
      },
    });
    this.searchValue = '';
    this.filterValue = '';
    this.focusSearchInput();
  }

  private focusSearchInput(): void {
    setTimeout(() => this.buscadorProducto?.nativeElement.focus());
  }

  claseStock(producto: Product): string {
    return stockStatus(producto);
  }

  get limiteProductosAlcanzado(): boolean {
    const s = this.license.snapshot;
    return Boolean(
      s && s.maxProducts !== -1 && s.currentProducts >= s.maxProducts,
    );
  }
  get resumenLicenciaProductos(): string {
    const s = this.license.snapshot;
    return !s
      ? ''
      : `Productos: ${s.currentProducts} / ${s.maxProducts === -1 ? 'Ilimitados' : s.maxProducts.toLocaleString('es-AR')}`;
  }

  iconoStock(producto: Product): string {
    return stockStatus(producto) !== 'stock-ok'
      ? 'warning_amber'
      : 'check_circle';
  }

  textoStock(producto: Product): string {
    if (stockStatus(producto) === 'sin-stock') return 'Sin stock';
    const cantidad = new Intl.NumberFormat('es-AR', {
      maximumFractionDigits: 6,
    }).format(Number(producto.availableStock));
    return producto.variantStockManaged
      ? `Stock total en variantes: ${cantidad} ${producto.baseUnit?.symbol || 'un.'}`
      : `${cantidad} ${producto.baseUnit?.symbol || 'un.'}`;
  }

  promocionVigente(producto: Product): boolean {
    if (!producto.promotionActive) return false;
    const hoy = new Date();
    const fechaLocal = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`;
    const desde = producto.promotionStartsOn?.slice(0, 10);
    const hasta = producto.promotionEndsOn?.slice(0, 10);
    return (!desde || desde <= fechaLocal) && (!hasta || hasta >= fechaLocal);
  }

  promocionProgramada(producto: Product): boolean {
    if (!producto.promotionActive) return false;
    const hoy = new Date();
    const fechaLocal = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`;
    return (producto.promotionStartsOn?.slice(0, 10) ?? '') > fechaLocal;
  }

  precioPromocionalInformativo(producto: Product): number | null {
    if (!this.promocionVigente(producto) || producto.promotionScope !== 'PRODUCTO_COMPLETO' || producto.promotionDiscountType !== 'PORCENTAJE') return null;
    const precio = Number(producto.salePrice);
    const porcentaje = Number(producto.promotionDiscountValue);
    if (!Number.isFinite(precio) || !Number.isFinite(porcentaje) || porcentaje < 0 || porcentaje > 100) return null;
    return Math.round(precio * 100 * (100 - porcentaje) / 100) / 100;
  }

  vencimientoPromocion(producto: Product): string | null {
    const fecha = producto.promotionEndsOn?.slice(0, 10);
    if (!fecha) return null;
    const [anio, mes, dia] = fecha.split('-');
    return anio && mes && dia ? `${dia}/${mes}/${anio}` : null;
  }

  filterValue: string = '';

  onFilter(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.filterValue = value;

    // Siempre volver a la primera página
    this.pageIndex = 0;

    this.getProducts(0, this.pageSize, this.filterValue);
  }

  exportProducts(): void {
    if (this.exporting) return;
    this.exporting = true;
    this.productService.exportProducts().subscribe({
      next: (file) => {
        const url = URL.createObjectURL(file);
        const link = document.createElement('a');
        link.href = url; link.download = `productos-${new Date().toISOString().slice(0, 10)}.xlsx`;
        link.click(); URL.revokeObjectURL(url);
        this.toastr.success('Exportación de productos descargada.'); this.exporting = false;
      },
      error: () => { this.exporting = false; this.toastr.error('No se pudo exportar los productos.'); },
    });
  }
}
