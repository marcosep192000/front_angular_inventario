import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { Subscription, finalize, interval } from 'rxjs';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { ToastrService } from 'ngx-toastr';

import { GastronomyKitchenItem, GastronomyPreparationStatus } from '../../interfaces/gastronomy';
import { GastronomyService } from '../../services/gastronomy.service';

interface KitchenArrivalAlert {
  orderId: number;
  place: string;
  products: string[];
  newOrder: boolean;
}

@Component({
  selector: 'app-gastronomy-kitchen',
  standalone: true,
  imports: [CommonModule, MatButtonModule, MatIconModule, MatProgressSpinnerModule],
  templateUrl: './gastronomy-kitchen.component.html',
  styleUrl: './gastronomy-kitchen.component.css',
})
export class GastronomyKitchenComponent implements OnInit, OnDestroy {
  items: GastronomyKitchenItem[] = [];
  loading = true;
  readonly columns: ReadonlyArray<{ status: GastronomyPreparationStatus; title: string }> = [
    { status: 'NEW', title: 'Pendientes' },
    { status: 'IN_PREPARATION', title: 'En preparación' },
    { status: 'READY', title: 'Listos' },
  ];
  private readonly changing = new Set<number>();
  private readonly deliveringOrders = new Set<number>();
  private readonly knownOrderIds = new Set<number>();
  private readonly knownItemIds = new Set<number>();
  private polling = false;
  private refreshPolling?: Subscription;
  private waitClock?: Subscription;
  private waitNow = Date.now();
  private receivedInitialItems = false;
  private audioContext?: AudioContext;
  newOrderIds: number[] = [];
  arrivalAlerts: KitchenArrivalAlert[] = [];
  soundEnabled = false;
  audioReady = false;

  constructor(private readonly gastronomyService: GastronomyService, private readonly toastr: ToastrService) {}

  ngOnInit(): void {
    this.waitNow = Date.now();
    this.load();
    this.refreshPolling = interval(10_000).subscribe(() => this.load(false));
    this.waitClock = interval(60_000).subscribe(() => this.waitNow = Date.now());
  }
  ngOnDestroy(): void {
    this.refreshPolling?.unsubscribe();
    this.waitClock?.unsubscribe();
    void this.audioContext?.close();
  }

  load(showError = true): void {
    if (this.polling) return;
    this.polling = true;
    this.loading = true;
    this.gastronomyService.kitchenItems().pipe(finalize(() => { this.loading = false; this.polling = false; })).subscribe({
      next: items => {
        this.detectNewOrders(items);
        this.items = items;
        const activeOrderIds = new Set(items.map(item => item.orderId));
        this.newOrderIds = this.newOrderIds.filter(orderId => activeOrderIds.has(orderId));
        this.arrivalAlerts = this.arrivalAlerts.filter(alert => activeOrderIds.has(alert.orderId));
      },
      error: () => { if (showError) this.toastr.error('No se pudieron cargar los pedidos de cocina.'); },
    });
  }

  itemsFor(status: GastronomyPreparationStatus): GastronomyKitchenItem[] {
    return this.items
      .map((item, index) => ({ item, index }))
      .filter(({ item }) => item.preparationStatus === status)
      .sort((left, right) => this.orderTime(left.item) - this.orderTime(right.item)
        || left.item.orderId - right.item.orderId || left.index - right.index)
      .map(({ item }) => item);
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

  waitElapsed(item: GastronomyKitchenItem): string {
    const openedAt = Date.parse(item.orderCreatedAt);
    if (!Number.isFinite(openedAt) || openedAt > this.waitNow) return '';
    const minutes = Math.floor((this.waitNow - openedAt) / 60_000);
    if (minutes < 1) return 'Hace menos de 1 min';
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;
    return hours === 0 ? `Hace ${minutes} min` : remainingMinutes === 0 ? `Hace ${hours} h` : `Hace ${hours} h ${remainingMinutes} min`;
  }

  isNewOrder(item: GastronomyKitchenItem): boolean { return this.newOrderIds.includes(item.orderId); }
  toggleSound(): void {
    this.soundEnabled = !this.soundEnabled;
    if (!this.soundEnabled) { this.audioReady = false; return; }
    void this.armAudio();
  }
  testSound(): void { if (this.soundEnabled) void this.playNewOrderSound(); }
  dismissNewOrders(): void { this.newOrderIds = []; this.arrivalAlerts = []; }

  private change(item: GastronomyKitchenItem, status: 'IN_PREPARATION' | 'READY'): void {
    if (this.changing.has(item.itemId)) return;
    this.changing.add(item.itemId);
    this.gastronomyService.changeKitchenPreparation(item.itemId, { status }).subscribe({
      next: () => { this.changing.delete(item.itemId); this.load(); },
      error: error => { this.changing.delete(item.itemId); this.toastr.error(error?.error?.message ?? 'No se pudo actualizar el estado de cocina.'); this.load(); },
    });
  }

  private detectNewOrders(items: GastronomyKitchenItem[]): void {
    const orderIds = [...new Set(items.map(item => item.orderId))];
    if (!this.receivedInitialItems) {
      orderIds.forEach(orderId => this.knownOrderIds.add(orderId));
      items.forEach(item => this.knownItemIds.add(item.itemId));
      this.receivedInitialItems = true;
      return;
    }
    const newIds = orderIds.filter(orderId => !this.knownOrderIds.has(orderId));
    const newOrderIds = new Set(newIds);
    const newItems = items.filter(item => !this.knownItemIds.has(item.itemId));
    const addedItems = newItems.filter(item => !newOrderIds.has(item.orderId));
    orderIds.forEach(orderId => this.knownOrderIds.add(orderId));
    items.forEach(item => this.knownItemIds.add(item.itemId));
    if (!newIds.length && !addedItems.length) return;
    this.newOrderIds = [...new Set([...this.newOrderIds, ...newIds])];
    this.addArrivalAlerts(items.filter(item => newOrderIds.has(item.orderId)), true);
    this.addArrivalAlerts(addedItems, false);
    this.playNewOrderSound();
  }

  private addArrivalAlerts(items: GastronomyKitchenItem[], newOrder: boolean): void {
    const grouped = new Map<number, GastronomyKitchenItem[]>();
    items.forEach(item => grouped.set(item.orderId, [...(grouped.get(item.orderId) ?? []), item]));
    grouped.forEach((orderItems, orderId) => {
      const existing = this.arrivalAlerts.find(alert => alert.orderId === orderId && alert.newOrder === newOrder);
      const products = [...new Set(orderItems.map(item => item.productNameSnapshot))];
      if (existing) existing.products = [...new Set([...existing.products, ...products])];
      else this.arrivalAlerts.push({ orderId, place: this.consumptionLabel(orderItems[0]), products, newOrder });
    });
  }

  private orderTime(item: GastronomyKitchenItem): number {
    const time = Date.parse(item.orderCreatedAt);
    return Number.isFinite(time) ? time : Number.MAX_SAFE_INTEGER;
  }

  private async armAudio(): Promise<boolean> {
    try {
      const AudioContextType = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioContextType) return false;
      this.audioContext ??= new AudioContextType();
      if (this.audioContext.state !== 'running') await this.audioContext.resume();
      this.audioReady = this.audioContext.state === 'running';
      return this.audioReady;
    } catch {
      this.audioReady = false;
      return false;
    }
  }

  private async playNewOrderSound(): Promise<void> {
    if (!this.soundEnabled) return;
    if (!await this.armAudio() || !this.audioContext) return;
    const oscillator = this.audioContext.createOscillator();
    const gain = this.audioContext.createGain();
    oscillator.frequency.value = 880;
    gain.gain.setValueAtTime(0.06, this.audioContext.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.audioContext.currentTime + 0.16);
    oscillator.connect(gain).connect(this.audioContext.destination);
    oscillator.start();
    oscillator.stop(this.audioContext.currentTime + 0.16);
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
