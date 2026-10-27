import { CommonModule } from '@angular/common';
import { Component, Inject, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { Router } from '@angular/router';
import { ToastrService } from 'ngx-toastr';

import { GastronomyCheckoutDocument, GastronomyCourier, GastronomyDeliveryStatus, GastronomyGroup, GastronomyOrderItem, GastronomyOrderItemRequest, GastronomyOrderResponse } from '../../interfaces/gastronomy';
import { PagoTicketRequest } from '../../interfaces/pago-ticket';
import { Client } from '../../interfaces/Client';
import { ProductItemSale } from '../../interfaces/ProductItemSale';
import { ClientService } from '../../services/client.service';
import { CtaCteService } from '../../services/cta-cte.service';
import { GastronomyService } from '../../services/gastronomy.service';
import { ProductService } from '../../services/product.service';
import { TotalSaleComponent } from '../crud-sale/total-sale/total-sale.component';
import { ImptimirTicketComponent } from '../crud-sale/imprimir-ticket/imptimir-ticket/imptimir-ticket.component';
import { GastronomyItemOptionsDialogComponent, GastronomyItemOptionsDialogResult } from './gastronomy-item-options-dialog.component';
import { GastronomyCancelEmptyDialogComponent } from './gastronomy-cancel-empty-dialog.component';

export interface GastronomyOrderDialogData {
  orderId: number;
}

@Component({
  selector: 'app-gastronomy-order-dialog',
  standalone: true,
  imports: [CommonModule, FormsModule, MatButtonModule, MatDialogModule, MatFormFieldModule, MatIconModule, MatInputModule, MatProgressSpinnerModule, MatSelectModule],
  templateUrl: './gastronomy-order-dialog.component.html',
  styleUrl: './gastronomy-order-dialog.component.css',
})
export class GastronomyOrderDialogComponent implements OnInit {
  order: GastronomyOrderResponse | null = null;
  loading = true;
  operating = false;
  searching = false;
  search = '';
  products: ProductItemSale[] = [];
  selectedProduct: ProductItemSale | null = null;
  quantity = 1;
  itemObservation = '';
  editingItemId: number | null = null;
  editQuantity = 1;
  editObservation = '';
  cancellingItemId: number | null = null;
  cancellationReason = '';
  checkoutInProgress = false;
  sendingToKitchen = false;
  deliveryStatusUpdating = false;
  deliveryOperationInProgress = false;
  couriers: GastronomyCourier[] = [];
  selectedCourierId: number | null = null;
  checkoutDocument: GastronomyCheckoutDocument = 'FACTURA_C';

  constructor(
    private readonly gastronomyService: GastronomyService,
    private readonly productService: ProductService,
    private readonly clientService: ClientService,
    private readonly ctaCteService: CtaCteService,
    private readonly toastr: ToastrService,
    private readonly dialogRef: MatDialogRef<GastronomyOrderDialogComponent>,
    private readonly dialog: MatDialog,
    private readonly router: Router,
    @Inject(MAT_DIALOG_DATA) readonly data: GastronomyOrderDialogData,
  ) {}

  ngOnInit(): void {
    this.loadOrder();
  }

  close(): void {
    this.dialogRef.close();
  }

  get canCheckout(): boolean {
    return !this.isCodDelivery && (this.order?.status === 'OPEN' || this.order?.status === 'READY');
  }
  get canCancelEmpty(): boolean { return !!this.order && this.order.status === 'OPEN' && !this.order.items.some(item => !item.cancelled) && !this.operating; }
  cancelEmpty(): void { if (!this.canCancelEmpty || !this.order) return; const order=this.order; this.dialog.open(GastronomyCancelEmptyDialogComponent,{width:'440px',maxWidth:'94vw',data:{orderId:order.id,tableName:order.tableName}}).afterClosed().subscribe((reason:string|undefined)=>{if(!reason||this.operating)return;this.operating=true;this.gastronomyService.cancelEmptyOrder(order.id,{reason}).subscribe({next:()=>{this.toastr.success('Comanda cancelada y mesa liberada.');this.dialogRef.close({cancelEmptySuccess:true,orderId:order.id});},error:error=>{this.operating=false;this.toastr.error(this.message(error,'No se pudo cancelar la comanda.'));this.loadOrder();}});}); }

  get isCodDelivery(): boolean {
    return this.order?.origin === 'WEB' && this.order?.consumptionType === 'DELIVERY' && this.order?.cloudPaymentMethod === 'PAY_AT_STORE';
  }

  get isWebOrder(): boolean {
    return this.order?.origin === 'WEB';
  }

  get isLocalDelivery(): boolean {
    return this.order?.consumptionType === 'DELIVERY' && !this.isWebOrder;
  }

  get deliveryReadyForDispatch(): boolean {
    const active = this.order?.items.filter(item => !item.cancelled) ?? [];
    return active.length > 0 && active.every(item => item.preparationStatus === 'READY' || !!item.deliveredAt);
  }

  get isOperationallyConfirmed(): boolean { return !!this.order?.operationallyConfirmedAt; }
  get canConfirmOperationally(): boolean { return this.isLocalDelivery && !this.isOperationallyConfirmed && this.deliveryReadyForDispatch; }
  get canAssignCourier(): boolean { return this.isLocalDelivery && this.order?.deliveryStatus === 'PENDING'; }

  get canMarkOutForDelivery(): boolean {
    return this.isLocalDelivery && this.order?.deliveryStatus === 'PENDING' && this.isOperationallyConfirmed && !!this.order.courierId && this.deliveryReadyForDispatch;
  }

  get canMarkDelivered(): boolean {
    return this.isLocalDelivery && this.order?.deliveryStatus === 'OUT_FOR_DELIVERY';
  }

  deliveryStatusLabel(status: GastronomyDeliveryStatus | null | undefined): string {
    return status === 'OUT_FOR_DELIVERY' ? 'EN CAMINO' : status === 'DELIVERED' ? 'ENTREGADO' : 'PENDIENTE';
  }

  commercialStatusLabel(): string {
    return this.order?.status === 'CLOSED' ? 'COBRADO' : 'PENDIENTE DE COBRO';
  }

  changeLocalDeliveryStatus(status: GastronomyDeliveryStatus): void {
    if (!this.order || this.deliveryOperationInProgress || (status === 'OUT_FOR_DELIVERY' && !this.canMarkOutForDelivery) || (status === 'DELIVERED' && !this.canMarkDelivered)) return;
    this.deliveryStatusUpdating = this.deliveryOperationInProgress = true;
    this.gastronomyService.changeLocalDeliveryStatus(this.order.id, status).subscribe({
      next: () => {
        this.toastr.success(status === 'OUT_FOR_DELIVERY' ? 'Pedido marcado en camino.' : 'Entrega confirmada.');
        this.loadOrder();
        this.deliveryStatusUpdating = this.deliveryOperationInProgress = false;
      },
      error: error => {
        this.deliveryStatusUpdating = this.deliveryOperationInProgress = false;
        this.toastr.error(this.message(error, 'No se pudo actualizar el estado de entrega.'));
      },
    });
  }

  confirmDeliveryOperationally(): void {
    if (!this.order || this.deliveryOperationInProgress || !this.canConfirmOperationally) return;
    this.deliveryOperationInProgress = true;
    this.gastronomyService.confirmDeliveryOperationally(this.order.id).subscribe({
      next: () => { this.toastr.success('Pedido confirmado para despacho.'); this.deliveryOperationInProgress = false; this.loadOrder(); },
      error: error => { this.deliveryOperationInProgress = false; this.toastr.error(this.message(error, 'No se pudo confirmar el pedido.')); },
    });
  }

  assignDeliveryCourier(): void {
    if (!this.order || !this.selectedCourierId || this.deliveryOperationInProgress || !this.canAssignCourier) return;
    this.deliveryOperationInProgress = true;
    this.gastronomyService.assignDeliveryCourier(this.order.id, this.selectedCourierId).subscribe({
      next: () => { this.toastr.success('Cadete asignado.'); this.deliveryOperationInProgress = false; this.loadOrder(); },
      error: error => { this.deliveryOperationInProgress = false; this.toastr.error(this.message(error, 'No se pudo asignar el cadete.')); },
    });
  }

  get canSendToKitchen(): boolean {
    return (this.order?.status === 'OPEN' || this.order?.status === 'IN_PREPARATION')
      && this.order.items.some(item => !item.cancelled && item.kitchenSentAt === null);
  }

  get consumptionLabel(): string {
    if (this.order?.consumptionType === 'PICKUP') return 'RETIRO';
    if (this.order?.consumptionType === 'DELIVERY') return 'DELIVERY';
    return this.order?.tableName ?? 'Mesa';
  }

  isSentToKitchen(item: GastronomyOrderItem): boolean { return item.kitchenSentAt !== null; }

  sendToKitchen(): void {
    if (!this.order || !this.canSendToKitchen || this.sendingToKitchen) return;
    this.sendingToKitchen = true;
    this.gastronomyService.sendToKitchen(this.order.id).subscribe({
      next: () => { this.toastr.success('Pedido enviado a cocina'); this.dialogRef.close({ kitchenSent: true, orderId: this.order?.id }); this.router.navigate(['/dashboard/gastronomy/kitchen']); },
      error: error => { this.sendingToKitchen = false; this.toastr.error(this.message(error, 'No se pudo enviar el pedido a cocina.')); this.loadOrder(); },
    });
  }

  checkout(): void {
    if (!this.order || !this.canCheckout || this.checkoutInProgress) {
      return;
    }

    const sendPendingToKitchen = this.canSendToKitchen && window.confirm('¿Querés enviar este pedido a cocina?');
    this.checkoutInProgress = true;
    const clientId = this.order.clientId;
    if (clientId === null) {
      this.openPaymentSelector(null, undefined, sendPendingToKitchen);
      return;
    }

    this.clientService.obtenerClientePorId(clientId).subscribe({
      next: client => this.loadAccountAndOpenPaymentSelector(client, sendPendingToKitchen),
      error: () => this.openPaymentSelector(null, undefined, sendPendingToKitchen),
    });
  }

  loadOrder(): void {
    this.loading = true;
    this.gastronomyService.getOrder(this.data.orderId).subscribe({
      next: order => { this.order = order; this.selectedCourierId = order.courierId ?? null; this.loading = false; if (this.isLocalDelivery) this.loadCouriers(); },
      error: error => {
        this.loading = false;
        this.toastr.error(this.message(error, 'No se pudo cargar la comanda.'));
      },
    });
  }

  private loadCouriers(): void {
    this.gastronomyService.couriers().subscribe({
      next: couriers => this.couriers = couriers,
      error: () => this.couriers = [],
    });
  }

  searchProducts(): void {
    const query = this.search.trim();
    if (!query || this.operating || this.isWebOrder) {
      return;
    }
    this.searching = true;
    this.productService.searchForSale(query).subscribe({
      next: products => { this.products = products; this.searching = false; },
      error: error => {
        this.products = [];
        this.searching = false;
        this.toastr.error(this.message(error, 'No se pudieron buscar productos.'));
      },
    });
  }

  selectProduct(product: ProductItemSale): void {
    if (this.operating || this.isWebOrder) return;
    this.gastronomyService.groups(product.id).subscribe({
      next: groups => {
        this.products = [];
        if (!groups.length) {
          this.selectedProduct = product;
          this.quantity = 1;
          this.itemObservation = '';
          return;
        }
        this.openOptionsDialog(product, groups, 1, '', [], result => {
          if (!this.order || this.operating) return;
          this.selectedProduct = product;
          this.operate(this.gastronomyService.addOrderItem(this.order.id, this.itemRequest(product.id, result.quantity, result.observation, result.optionIds)), 'Producto agregado correctamente');
        });
      },
      error: error => this.toastr.error(this.message(error, 'No se pudieron cargar los modificadores.')),
    });
  }

  addItem(): void {
    if (!this.order || !this.selectedProduct || this.operating || this.isWebOrder || this.quantity <= 0) {
      return;
    }
    this.operate(this.gastronomyService.addOrderItem(this.order.id, this.itemRequest(this.selectedProduct.id, this.quantity, this.itemObservation)), 'Producto agregado correctamente');
  }

  beginEdit(item: GastronomyOrderItem): void {
    if (this.isWebOrder || this.isSentToKitchen(item)) return;
    this.gastronomyService.groups(item.productId).subscribe({
      next: groups => {
        if (!groups.length) {
          this.editingItemId = item.id;
          this.editQuantity = item.quantity;
          this.editObservation = item.observation ?? '';
          return;
        }
        this.openOptionsDialog({ id: item.productId, name: item.productName }, groups, item.quantity, item.observation ?? '', item.modifiers.map(modifier => modifier.optionId), result => {
          if (!this.order || this.operating) return;
          this.operate(this.gastronomyService.updateOrderItem(this.order.id, item.id, this.itemRequest(null, result.quantity, result.observation, result.optionIds)), 'Ítem actualizado correctamente');
        });
      },
      error: error => this.toastr.error(this.message(error, 'No se pudieron cargar los modificadores.')),
    });
  }

  cancelEdit(): void {
    this.editingItemId = null;
  }

  saveEdit(item: GastronomyOrderItem): void {
    if (!this.order || this.operating || this.isWebOrder || this.editQuantity <= 0) {
      return;
    }
    this.operate(this.gastronomyService.updateOrderItem(this.order.id, item.id, this.itemRequest(null, this.editQuantity, this.editObservation)), 'Ítem actualizado correctamente');
  }

  beginCancel(itemId: number): void {
    if (this.order?.items.find(item => item.id === itemId)?.kitchenSentAt !== null) return;
    this.cancellingItemId = itemId;
    this.cancellationReason = '';
  }

  cancelCancellation(): void {
    this.cancellingItemId = null;
  }

  confirmCancel(itemId: number): void {
    if (!this.order || this.operating || !this.cancellationReason.trim()) {
      return;
    }
    this.operate(this.gastronomyService.cancelOrderItem(this.order.id, itemId, { reason: this.cancellationReason.trim() }), 'Ítem cancelado correctamente');
  }

  private loadAccountAndOpenPaymentSelector(client: Client, sendPendingToKitchen = false): void {
    const account = client.cuentaCorriente;
    if (!account?.id || account.estado === false) {
      this.openPaymentSelector(client, undefined, sendPendingToKitchen);
      return;
    }
    this.ctaCteService.obtenerHistorialCuenta(client.id).subscribe({
      next: history => this.openPaymentSelector(client, Math.max(0, Number(history.saldoDisponible) || 0), sendPendingToKitchen),
      error: () => this.openPaymentSelector(client, undefined, sendPendingToKitchen),
    });
  }

  private openPaymentSelector(client: Client | null, availableCredit?: number, sendPendingToKitchen = false): void {
    if (!this.order) {
      this.checkoutInProgress = false;
      return;
    }
    const account = client?.cuentaCorriente;
    const cuentaCorriente = account?.id && account.estado !== false
      ? { id: account.id, habilitada: true, disponible: availableCredit ?? Math.max(0, Number(account.saldo) || 0) }
      : { id: null, habilitada: false, disponible: 0 };
    this.dialog.open(TotalSaleComponent, {
      disableClose: true,
      autoFocus: true,
      hasBackdrop: true,
      closeOnNavigation: false,
      width: '820px',
      maxWidth: 'calc(100vw - 32px)',
      maxHeight: '92vh',
      data: {
        tipoDocumento: this.checkoutDocument,
        client: this.order.clientId ?? 0,
        clienteNombre: client ? `${client.name} ${client.lastName ?? ''}`.trim() : 'Consumidor final',
        totalPrice: this.checkoutTotal,
        cuentaCorriente,
      },
    }).afterClosed().subscribe((result: { pagos?: PagoTicketRequest[] } | undefined) => {
      if (!result?.pagos?.length) {
        this.checkoutInProgress = false;
        return;
      }
      this.confirmCheckout(result.pagos as PagoTicketRequest[], cuentaCorriente.id, sendPendingToKitchen);
    });
  }

  private get checkoutTotal(): number {
    if (!this.order) {
      return 0;
    }
    const deliveryFee = this.order.consumptionType === 'DELIVERY'
      ? Number(this.order.deliveryFee) || 0
      : 0;
    return Math.round((this.order.total + deliveryFee + Number.EPSILON) * 100) / 100;
  }

  private confirmCheckout(pagos: PagoTicketRequest[], ctaCte: number | null, sendPendingToKitchen = false): void {
    if (!this.order) {
      this.checkoutInProgress = false;
      return;
    }
    const onlyAccount = pagos.every(payment => payment.medioPago === 'CUENTA_CORRIENTE');
    this.gastronomyService.checkoutOrder(this.order.id, {
      tipoDocumento: this.checkoutDocument,
      clientId: this.order.clientId,
      condicionVenta: onlyAccount ? 'CTA_CTE' : 'CONTADO',
      medioPago: pagos[0].medioPago,
      pagos,
      ctaCte: pagos.some(payment => payment.medioPago === 'CUENTA_CORRIENTE') ? ctaCte : null,
      puntoCajaId: null,
      modoFacturacion: 'INTERNA',
      sendPendingToKitchen,
    }).subscribe({
      next: response => {
        this.toastr.success('Mesa cobrada correctamente');
        this.dialogRef.close({ checkoutSuccess: true, orderId: this.order?.id });
        this.dialog.open(ImptimirTicketComponent, {
          width: '560px', maxWidth: '96vw', disableClose: true,
          data: { tipo: 'VENTA', id: response.ticketId },
        });
        if (sendPendingToKitchen) this.router.navigate(['/dashboard/gastronomy/kitchen']);
      },
      error: error => {
        this.checkoutInProgress = false;
        this.toastr.error(this.message(error, 'No se pudo cobrar la mesa.'));
      },
    });
  }

  private operate(request: ReturnType<GastronomyService['addOrderItem']>, successMessage: string): void {
    this.operating = true;
    request.subscribe({
      next: () => {
        this.editingItemId = null;
        this.cancellingItemId = null;
        this.selectedProduct = null;
        this.toastr.success(successMessage);
        this.refreshAfterOperation();
      },
      error: error => {
        this.operating = false;
        this.toastr.error(this.message(error, 'No se pudo actualizar la comanda.'));
        this.loadOrder();
      },
    });
  }

  private refreshAfterOperation(): void {
    this.gastronomyService.getOrder(this.data.orderId).subscribe({
      next: order => { this.order = order; this.operating = false; },
      error: error => {
        this.operating = false;
        this.toastr.error(this.message(error, 'La operación se realizó, pero no se pudo refrescar la comanda.'));
      },
    });
  }

  private refreshKitchenSend(): void {
    this.gastronomyService.getOrder(this.data.orderId).subscribe({
      next: order => { this.order = order; this.sendingToKitchen = false; },
      error: error => { this.sendingToKitchen = false; this.toastr.error(this.message(error, 'El pedido fue enviado, pero no se pudo refrescar la comanda.')); },
    });
  }

  private openOptionsDialog(product: { id: number; name: string }, groups: GastronomyGroup[], quantity: number, observation: string, optionIds: number[], confirmed: (result: GastronomyItemOptionsDialogResult) => void): void {
    this.dialog.open(GastronomyItemOptionsDialogComponent, {
      width: '560px', maxWidth: 'calc(100vw - 24px)', maxHeight: '88vh', autoFocus: false,
      data: { product, groups, quantity, observation, optionIds },
    }).afterClosed().subscribe((result: GastronomyItemOptionsDialogResult | undefined) => { if (result) confirmed(result); });
  }

  private itemRequest(productId: number | null, quantity: number, observation: string, optionIds: number[] | null = null): GastronomyOrderItemRequest {
    return { productId, variantId: null, presentationId: null, inputUnitId: null, quantity: Number(quantity), observation: observation.trim() || null, optionIds };
  }

  private message(error: any, fallback: string): string {
    return error?.error?.message ?? error?.error?.error ?? fallback;
  }
}
