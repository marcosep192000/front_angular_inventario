import { stockStatus } from './product-stock.utils';
import { Component, OnInit, ViewChild, AfterViewInit } from '@angular/core';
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
import { catchError, debounceTime, distinctUntilChanged, map, switchMap, tap } from 'rxjs/operators';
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
  loading = false;
  // busqueda
  searchTerm = '';
  private searchSubject = new Subject<string>();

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

  constructor(
    private productService: ProductService,
    public dialog: MatDialog,
    public license: LicenseService,
    private toastr: ToastrService,
  ) {}

  ngOnInit(): void {
    this.getProducts(0, this.pageSize);

    this.searchSubject
      .pipe(
        map((value) => value.trim().replace(/\s+/g, ' ')),
        debounceTime(400),
        distinctUntilChanged(),
        tap((value) => {
          this.searchTerm = value;
          this.pageIndex = 0;
        }),
        switchMap((value) => this.productService.getProducts(0, this.pageSize, value).pipe(
          catchError((err) => {
            console.error('Error al buscar productos', err);
            return EMPTY;
          }),
        )),
      )
      .subscribe((res) => {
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
    this.loading = true;
    this.productService.getProducts(page, size, search).subscribe({
      next: (res) => {
        this.dataSource.data = res.content;
        this.totalElements = res.totalElements;
        this.pageIndex = page;
        this.loading = false;
      },
      error: (err) => {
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
    this.filterValue = value;
    this.searchSubject.next(value);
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

  filterValue: string = '';

  onFilter(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.filterValue = value;

    // Siempre volver a la primera página
    this.pageIndex = 0;

    this.getProducts(0, this.pageSize, this.filterValue);
  }
}
