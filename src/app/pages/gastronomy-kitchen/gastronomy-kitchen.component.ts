import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { ToastrService } from 'ngx-toastr';

import { GastronomyKitchenItem, GastronomyPreparationStatus } from '../../interfaces/gastronomy';
import { GastronomyService } from '../../services/gastronomy.service';

@Component({
  selector: 'app-gastronomy-kitchen',
  standalone: true,
  imports: [CommonModule, MatButtonModule, MatIconModule, MatProgressSpinnerModule],
  templateUrl: './gastronomy-kitchen.component.html',
  styleUrl: './gastronomy-kitchen.component.css',
})
export class GastronomyKitchenComponent implements OnInit {
  items: GastronomyKitchenItem[] = [];
  loading = true;
  readonly columns: ReadonlyArray<{ status: GastronomyPreparationStatus; title: string }> = [
    { status: 'NEW', title: 'Pendientes' },
    { status: 'IN_PREPARATION', title: 'En preparación' },
    { status: 'READY', title: 'Listos' },
  ];
  private readonly changing = new Set<number>();
  private readonly deliveringOrders = new Set<number>();

  constructor(private readonly gastronomyService: GastronomyService, private readonly toastr: ToastrService) {}

  ngOnInit(): void { this.load(); }

  load(): void {
    this.loading = true;
    this.gastronomyService.kitchenItems().subscribe({
      next: items => { this.items = items; this.loading = false; },
      error: () => { this.items = []; this.loading = false; this.toastr.error('No se pudieron cargar los pedidos de cocina.'); },
    });
  }

  itemsFor(status: GastronomyPreparationStatus): GastronomyKitchenItem[] {
    return this.items.filter(item => item.preparationStatus === status);
  }

  countFor(status: GastronomyPreparationStatus): number { return this.ordersFor(status).length; }

  ordersFor(status: GastronomyPreparationStatus): Array<{ orderId: number; items: GastronomyKitchenItem[] }> {
    const groups = new Map<number, GastronomyKitchenItem[]>();
    this.items.forEach(item => groups.set(item.orderId, [...(groups.get(item.orderId) ?? []), item]));
    return [...groups].map(([orderId, items]) => ({ orderId, items })).filter(order => this.orderStage(order) === status);
  }

  isChanging(item: GastronomyKitchenItem): boolean { return this.changing.has(item.itemId); }

  prepare(item: GastronomyKitchenItem): void { this.change(item, 'IN_PREPARATION'); }
  ready(item: GastronomyKitchenItem): void { this.change(item, 'READY'); }
  orderReady(order: { items: GastronomyKitchenItem[] }): boolean { return order.items.every(item => item.kitchenSentAt !== null && item.preparationStatus === 'READY'); }
  isCodOrder(order: { items: GastronomyKitchenItem[] }): boolean { const item = order.items[0]; return !!item && item.origin === 'WEB' && item.consumptionType === 'DELIVERY' && item.cloudPaymentMethod === 'PAY_AT_STORE'; }
  isDelivering(orderId: number): boolean { return this.deliveringOrders.has(orderId); }
  deliverOrder(order: { orderId: number; items: GastronomyKitchenItem[] }): void {
    if (!this.orderReady(order) || this.isCodOrder(order) || this.deliveringOrders.has(order.orderId)) return;
    this.deliveringOrders.add(order.orderId);
    this.gastronomyService.deliverKitchenOrder(order.orderId).subscribe({
      next: () => { this.deliveringOrders.delete(order.orderId); this.load(); },
      error: error => { this.deliveringOrders.delete(order.orderId); this.toastr.error(this.deliveryError(error)); this.load(); },
    });
  }

  consumptionLabel(item: GastronomyKitchenItem): string {
    if (item.tableName) return item.tableName;
    return item.consumptionType === 'PICKUP' ? 'Retiro' : item.consumptionType === 'DELIVERY' ? 'Delivery' : 'Mesa';
  }

  elapsed(item: GastronomyKitchenItem): string {
    const sentAt = new Date(item.kitchenSentAt).getTime();
    if (Number.isNaN(sentAt)) return '';
    const minutes = Math.max(0, Math.floor((Date.now() - sentAt) / 60000));
    return minutes === 0 ? 'Recién enviado' : `${minutes} min en cocina`;
  }

  private change(item: GastronomyKitchenItem, status: 'IN_PREPARATION' | 'READY'): void {
    if (this.changing.has(item.itemId)) return;
    this.changing.add(item.itemId);
    this.gastronomyService.changeKitchenPreparation(item.itemId, { status }).subscribe({
      next: () => { this.changing.delete(item.itemId); this.load(); },
      error: error => { this.changing.delete(item.itemId); this.toastr.error(error?.error?.message ?? 'No se pudo actualizar el estado de cocina.'); this.load(); },
    });
  }

  private orderStage(order: { items: GastronomyKitchenItem[] }): GastronomyPreparationStatus {
    if (order.items.some(item => item.preparationStatus === 'NEW')) return 'NEW';
    if (order.items.some(item => item.preparationStatus === 'IN_PREPARATION')) return 'IN_PREPARATION';
    return 'READY';
  }

  private deliveryError(error: any): string {
    const body = error?.error;
    const message = typeof body?.message === 'string' ? body.message : typeof body?.error === 'string' ? body.error : '';
    const known = ['Primero registrá el cobro para entregar este pedido', 'Todavía hay productos pendientes de preparación', 'Este pedido ya fue entregado'];
    return known.find(value => message.includes(value)) ?? (message || (error?.status === 0 ? 'No se pudo conectar con el servidor.' : 'No se pudo entregar el pedido.'));
  }
}
