import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { ToastrService } from 'ngx-toastr';
import { forkJoin } from 'rxjs';

import { GastronomyConsumptionType, GastronomyOrderResponse, GastronomyTable } from '../../interfaces/gastronomy';
import { GastronomyService } from '../../services/gastronomy.service';
import { GastronomyTableAdminDialogComponent } from './gastronomy-table-admin-dialog.component';
import { GastronomyOpenTableDialogComponent } from './gastronomy-open-table-dialog.component';
import { GastronomyOrderDialogComponent } from './gastronomy-order-dialog.component';
import { GastronomyCounterOrderDialogComponent } from './gastronomy-counter-order-dialog.component';
import { orderStatusLabel, paymentMethodLabel, paymentStatusLabel } from '../../shared/gastronomy-order-labels';

@Component({
  selector: 'app-gastronomy-salon',
  standalone: true,
  imports: [CommonModule, MatButtonModule, MatDialogModule, MatIconModule],
  templateUrl: './gastronomy-salon.component.html',
  styleUrl: './gastronomy-salon.component.css',
})
export class GastronomySalonComponent implements OnInit {
  tables: GastronomyTable[] = [];
  counterOrders: GastronomyOrderResponse[] = [];
  loading = true;

  get totalTables(): number { return this.tables.length; }
  get freeTables(): number { return this.tables.filter(table => !table.occupied).length; }
  get occupiedTables(): number { return this.tables.filter(table => table.occupied).length; }

  constructor(
    private readonly gastronomyService: GastronomyService,
    private readonly toastr: ToastrService,
    private readonly dialog: MatDialog,
  ) {}

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading = true;
    forkJoin({ tables: this.gastronomyService.listTables(), counterOrders: this.gastronomyService.activeCounterOrders() }).subscribe({
      next: ({ tables, counterOrders }) => {
        this.tables = tables.filter(table => table.active === true);
        this.counterOrders = counterOrders;
        this.loading = false;
      },
      error: () => {
        this.tables = [];
        this.counterOrders = [];
        this.loading = false;
        this.toastr.error('No se pudieron cargar las mesas del salón.');
      },
    });
  }

  openTableAdministration(): void {
    this.dialog.open(GastronomyTableAdminDialogComponent, {
      width: '680px',
      maxWidth: '94vw',
      data: { refreshSalon: () => this.load() },
    });
  }

  openCounterOrder(consumptionType: 'PICKUP' | 'DELIVERY'): void {
    this.dialog.open(GastronomyCounterOrderDialogComponent, {
      width: '500px',
      maxWidth: '94vw',
      data: { consumptionType },
    }).afterClosed().subscribe((order: GastronomyOrderResponse | undefined) => {
      if (order) this.openOrder(order.id);
    });
  }

  selectTable(table: GastronomyTable): void {
    if (table.occupied) {
      if (table.orderId === null) {
        this.toastr.error('No se pudo identificar la comanda de la mesa.');
        return;
      }
      this.openOrder(table.orderId);
      return;
    }

    this.dialog.open(GastronomyOpenTableDialogComponent, {
      width: '400px',
      maxWidth: '94vw',
      data: { table, refreshSalon: () => this.load() },
    });
  }

  openOrder(orderId: number): void {
    this.dialog.open(GastronomyOrderDialogComponent, {
      width: '920px',
      maxWidth: '96vw',
      maxHeight: '92vh',
      data: { orderId },
    }).afterClosed().subscribe(() => this.load());
  }

  orderStatusLabel(value?: string | null): string { return orderStatusLabel(value); }
  paymentMethodLabel(value?: string | null): string { return paymentMethodLabel(value); }
  paymentStatusLabel(value?: string | null): string { return paymentStatusLabel(value); }
}
