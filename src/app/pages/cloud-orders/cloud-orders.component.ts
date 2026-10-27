import { CommonModule } from '@angular/common';
import { Component, HostListener, OnInit } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatSelectModule } from '@angular/material/select';
import { MatDialog } from '@angular/material/dialog';
import { ToastrService } from 'ngx-toastr';
import {
  Subject,
  debounceTime,
  distinctUntilChanged,
  switchMap,
  of,
} from 'rxjs';
import {
  ClientOption,
  CloudOrderDetail,
  CloudOrderItem,
  CloudOrderStatus,
  CloudOrderSummary,
  CloudVariant,
} from '../../interfaces/cloud-order';
import { CloudOrderService } from '../../services/cloud-order.service';
import { CajaService } from '../../services/caja.service';
import { PuntoCaja } from '../../interfaces/punto-caja';
import { AdministracionService } from '../../services/administracion.service';
import { GastronomyOrderDialogComponent } from '../gastronomy-salon/gastronomy-order-dialog.component';
import { CloudOrderNotificationService } from '../../services/cloud-order-notification.service';
import { GastronomyService } from '../../services/gastronomy.service';
import { DeliveryCashSettlementView, GastronomyCheckoutDocument, GastronomyCourier, GastronomyOrderResponse } from '../../interfaces/gastronomy';
import { TokenService } from '../../services/token.service';
import { ClientService } from '../../services/client.service';
import { ImptimirTicketComponent } from '../crud-sale/imprimir-ticket/imptimir-ticket/imptimir-ticket.component';
export function formatVariantAttributes(attributes?: string): string {
  if (!attributes) return '';
  try {
    return Object.entries(JSON.parse(attributes) as Record<string, string>)
      .map(([name, value]) => `${name}: ${value}`)
      .join(' · ');
  } catch { return ''; }
}
export function variantRequiresReview(item: Pick<CloudOrderItem, 'externalVariantId' | 'resolvedVariantId'>) {
  return !!item.externalVariantId && !item.resolvedVariantId;
}
export function billingLabel(conversionStatus?: string, ticketId?: number): string {
  if (conversionStatus === 'SUCCESS' && ticketId) return `Facturado · Ticket #${ticketId}`;
  if (conversionStatus === 'FAILED') return 'Facturación rechazada';
  return 'Pendiente de facturación';
}
@Component({
  selector: 'app-cloud-orders',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatPaginatorModule,
    MatSelectModule,
  ],
  templateUrl: './cloud-orders.component.html',
  styleUrl: './cloud-orders.component.css',
})
export class CloudOrdersComponent implements OnInit {
  readonly statuses: CloudOrderStatus[] = [
    'PENDING_REVIEW',
    'REVIEW_REQUIRED',
    'ACCEPTED',
    'REJECTED',
    'CONVERTED_TO_SALE',
    'PREPARING',
    'READY',
    'DELIVERED',
  ];
  orders: CloudOrderSummary[] = [];
  clients: ClientOption[] = [];
  variantOptions: Record<number, CloudVariant[]> = {};
  puntosCaja: PuntoCaja[] = [];
  selected?: CloudOrderDetail;
  mapUrl?: SafeResourceUrl;
  status?: CloudOrderStatus;
  search = '';
  clientQuery = '';
  cloudPending = false;
  page = 0;
  size = 20;
  total = 0;
  loading = false;
  processing = false;
  cajaAbierta = false;
  clientId?: number;
  puntoCajaId?: number;
  medioPago = 'EFECTIVO';
  tipoDocumento = 'FACTURA_B';
  codTipoDocumento: GastronomyCheckoutDocument = 'FACTURA_B';
  codCouriers: GastronomyCourier[] = [];
  codCourierId?: number;
  codSettlement?: DeliveryCashSettlementView;
  codSettlementKnown = false;
  codSettlementLoading = false;
  codSettlementError = false;
  codOrder?: GastronomyOrderResponse;
  codOrderLoading = false;
  codOrderError = false;
  codDispatching = false;
  historicalFulfillmentCompleting = false;
  codCollecting = false;
  codRemitting = false;
  codDefaultClient?: ClientOption;
  codDefaultClientLoading = false;
  codDefaultClientError = false;
  businessType = '';
  private clientSearch$ = new Subject<string>();
  private detailRequestVersion = 0;
  constructor(
    private api: CloudOrderService,
    private cajaService: CajaService,
    private toast: ToastrService,
    private sanitizer: DomSanitizer,
    private admin: AdministracionService,
    private dialog: MatDialog,
    private notifications: CloudOrderNotificationService,
    private gastronomy: GastronomyService,
    private tokenService: TokenService,
    private clientService: ClientService,
  ) {}
  @HostListener('document:keydown.escape')
  closeModal() {
    if (!this.processing && !this.codDispatching && !this.codCollecting && !this.codRemitting) {
      this.detailRequestVersion++;
      this.selected = undefined;
      this.mapUrl = undefined;
      this.resetCodState();
    }
  }
  private setMapUrl(order: CloudOrderDetail) {
    if (order.fulfillmentType !== 'DELIVERY' || order.latitude === null || order.longitude === null || !Number.isFinite(order.latitude) || !Number.isFinite(order.longitude)) { this.mapUrl = undefined; return; }
    const delta = 0.012;
    const bbox = [order.longitude - delta, order.latitude - delta, order.longitude + delta, order.latitude + delta].join('%2C');
    this.mapUrl = this.sanitizer.bypassSecurityTrustResourceUrl(`https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${order.latitude}%2C${order.longitude}`);
  }
  printOrder() {
    const o = this.selected;
    if (!o) return;
    if (!o.ticketId) { this.toast.warning('El pedido todavía no posee un Ticket para imprimir.'); return; }
    this.dialog.open(ImptimirTicketComponent, {
      width: '560px', maxWidth: '96vw', disableClose: true,
      data: { tipo: 'VENTA', id: o.ticketId },
    });
    return;
    /*
    const esc = (value: unknown) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
    const money = (value: number | null | undefined) => new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS' }).format(Number(value || 0));
    const delivery = o.fulfillmentType === 'DELIVERY'
      ? `<h2>ENVÍO A DOMICILIO</h2><p>${esc(o.deliveryAddress)}${o.deliveryCity ? `<br>${esc(o.deliveryCity)}` : ''}${o.deliveryZoneName ? `<br>Zona: ${esc(o.deliveryZoneName)}` : ''}${o.deliveryReference ? `<br>Referencia: ${esc(o.deliveryReference)}` : ''}<br>Teléfono: ${esc(o.customerPhone)}</p>`
      : '<h2>RETIRO EN EL LOCAL</h2>';
    const items = o.items.map((i) => `<tr><td>${esc(i.quantity)} × ${esc(i.snapshotName)}${i.resolvedVariantName ? `<br><small>${esc(i.resolvedVariantName)}</small>` : ''}</td><td>${money(i.orderUnitPrice)}</td><td>${money(i.subtotal)}</td></tr>`).join('');
    const win = window.open('', '_blank', 'noopener,noreferrer');
    if (!win) { this.toast.error('El navegador bloqueó la ventana de impresión.'); return; }
    win.document.write(`<!doctype html><html><head><title>Pedido ${esc(o.cloudOrderNumber)}</title><style>@page{size:A4;margin:18mm}body{font:14px Arial;color:#1f2937}h1{margin:0;font-size:22px}h2{font-size:13px;border-bottom:1px solid #bbb;padding-bottom:5px;margin-top:22px}p{line-height:1.55}table{width:100%;border-collapse:collapse}th,td{padding:9px 4px;border-bottom:1px solid #ddd;text-align:left}th:last-child,td:last-child{text-align:right}.total{font-size:18px;font-weight:bold;text-align:right;margin-top:15px}</style></head><body><h1>INVENTARIO PIXELS</h1><p>PEDIDO ONLINE<br><b>Pedido:</b> ${esc(o.cloudOrderNumber)}<br><b>Fecha:</b> ${new Date(o.cloudCreatedAt).toLocaleString('es-AR')}</p><h2>CLIENTE</h2><p>${esc(o.customerName)}<br>${esc(o.customerPhone)}${o.customerDocument ? `<br>${esc(o.customerDocument)}` : ''}</p><h2>MODALIDAD</h2>${delivery}<h2>PRODUCTOS</h2><table><thead><tr><th>Descripción</th><th>Unitario</th><th>Subtotal</th></tr></thead><tbody>${items}</tbody></table><h2>TOTALES</h2><p>Subtotal: ${money(o.subtotal)}<br>Costo de envío: ${money(o.shippingCost)}</p><p class="total">TOTAL: ${money(o.total)}</p><script>window.onload=()=>window.print()<\/script></body></html>`);
    win.document.close();
    */
  }
  ngOnInit() {
    this.load();
    this.admin.obtenerEmpresa().subscribe({
      next: (e) => {
        this.businessType = e.businessType || '';
        if (this.selected && this.isCodDelivery(this.selected)) this.initializeCod(this.selected, this.detailRequestVersion);
      },
      error: () => this.businessType = '',
    });
    this.cargarPuntosCaja();
    this.clientSearch$
      .pipe(
        debounceTime(300),
        distinctUntilChanged(),
        switchMap((q) =>
          q.trim().length >= 2
            ? this.api.clients(q.trim())
            : of({
                contenido: [],
                pagina: 0,
                tamanio: 15,
                totalElementos: 0,
                totalPaginas: 0,
              }),
        ),
      )
      .subscribe({
        next: (r) => (this.clients = r.contenido),
        error: (e) => this.fail(e),
      });
  }
  cargarPuntosCaja() {
    this.cajaService.getPuntosActivos().subscribe({
      next: (p) => {
        this.puntosCaja = p;
        const saved = Number(localStorage.getItem('inventario-punto-caja'));
        this.puntoCajaId =
          p.find((x) => x.id === saved)?.id ??
          (p.length === 1 ? p[0].id : undefined);
        this.cambiarPuntoCaja();
      },
      error: () => {
        this.puntosCaja = [];
        this.cajaAbierta = false;
      },
    });
  }
  cambiarPuntoCaja() {
    if (this.puntoCajaId)
      localStorage.setItem('inventario-punto-caja', String(this.puntoCajaId));
    if (!this.puntoCajaId) {
      this.cajaAbierta = false;
      return;
    }
    this.cajaService
      .getCajas(this.puntoCajaId)
      .subscribe({
        next: () => (this.cajaAbierta = true),
        error: () => (this.cajaAbierta = false),
      });
  }
  load() {
    this.loading = true;
    this.api
      .list(
        this.status,
        this.search.trim(),
        this.page,
        this.size,
        this.cloudPending,
      )
      .subscribe({
        next: (r) => {
          this.orders = r.contenido;
          this.total = r.totalElementos;
          this.loading = false;
        },
        error: (e) => this.fail(e),
      });
  }
  open(id: number) {
    const requestVersion = ++this.detailRequestVersion;
    const sameOrder = this.selected?.id === id;
    this.api.detail(id).subscribe({
      next: (o) => {
        if (this.detailRequestVersion !== requestVersion) return;
        this.selected = o;
        this.setMapUrl(o);
        if (o.localClientId) this.clientId = o.localClientId;
        else if (!sameOrder) this.clientId = undefined;
        this.resetCodState(sameOrder);
        if (this.isCodDelivery(o)) this.initializeCod(o, requestVersion);
        else if (this.isPrepaidDelivery(o)) this.loadCodCouriers(o, requestVersion);
        this.variantOptions = {};
        o.items
          .filter((i) => i.variantSelectionRequired)
          .forEach((i) => this.loadVariants(i.id));
      },
      error: (e) => {
        if (this.detailRequestVersion === requestVersion) this.fail(e);
      },
    });
  }
  filter() {
    this.page = 0;
    this.load();
  }
  paging(e: PageEvent) {
    this.page = e.pageIndex;
    this.size = e.pageSize;
    this.load();
  }
  searchClients(q: string) {
    this.clientSearch$.next(q);
  }
  selectClient(client: ClientOption) {
    this.clientId = client.id;
    this.codDefaultClient = undefined;
    this.codDefaultClientError = false;
    this.clientQuery = client.name;
    this.clients = [];
    this.link();
  }
  loadVariants(itemId: number) {
    if (!this.selected) return;
    this.api
      .variants(this.selected.id, itemId)
      .subscribe({
        next: (v) => (this.variantOptions[itemId] = v),
        error: (e) => this.fail(e),
      });
  }
  assignVariant(itemId: number, variantId: number | null) {
    if (!this.selected) return;
    this.processing = true;
    this.api
      .assignVariant(this.selected.id, itemId, variantId)
      .subscribe({
        next: () => this.done('Variante actualizada.'),
        error: (e) => this.fail(e),
      });
  }
  hasUnresolvedVariants() {
    return !!this.selected?.items.some(
      (i) => i.variantSelectionRequired && !i.resolvedVariantId,
    );
  }
  variantAttributes(item: CloudOrderItem): string {
    return formatVariantAttributes(item.variantAttributes);
  }
  variantRequiresReview(item: CloudOrderItem) {
    return variantRequiresReview(item);
  }
  requiresClient() {
    return this.selected?.paymentMethod === 'CURRENT_ACCOUNT';
  }
  isApprovedMercadoPago(order: CloudOrderDetail | undefined = this.selected) {
    return !!order && order.paymentMethod === 'MERCADO_PAGO' && order.paymentStatus === 'APPROVED'
      && !!order.externalPaymentId && order.paymentCurrency === 'ARS'
      && order.paidAmount === order.total;
  }
  canConvert() {
    return (
      this.businessType !== 'GASTRONOMY' && this.selected?.status === 'ACCEPTED' &&
      !this.hasUnresolvedVariants() &&
      this.cajaAbierta &&
      (!this.requiresClient() || !!this.clientId)
    );
  }
  isGastronomy(): boolean { return this.businessType === 'GASTRONOMY'; }
  openGastronomyOrder(): void {
    if (!this.selected?.gastronomyOrderId || this.processing) return;
    const cloudOrderId = this.selected.id;
    const gastronomyOrderId = this.selected.gastronomyOrderId;
    this.detailRequestVersion++;
    this.selected = undefined;
    this.mapUrl = undefined;
    this.resetCodState();
    this.dialog.open(GastronomyOrderDialogComponent, {
      width: '920px',
      maxWidth: '96vw',
      maxHeight: '92vh',
      autoFocus: false,
      panelClass: 'gastronomy-order-dialog',
      data: { orderId: gastronomyOrderId },
    }).afterClosed().subscribe(() => this.open(cloudOrderId));
  }
  retryResult() {
    if (!this.selected || this.processing) return;
    this.processing = true;
    this.api
      .retryResult(this.selected.id)
      .subscribe({
        next: () => this.done('Reintento Cloud procesado.'),
        error: (e) => this.fail(e),
      });
  }
  cloudLabel(s: string) {
    return (
      (
        {
          SYNCED: 'Sincronizado',
          PENDING: 'Pendiente',
          ERROR: 'Error',
        } as Record<string, string>
      )[s] || s
    );
  }
  billingLabel(conversionStatus?: string, ticketId?: number) {
    return billingLabel(conversionStatus, ticketId);
  }
  accept() {
    if (!this.selected || this.processing || this.hasUnresolvedVariants())
      return;
    this.processing = true;
    this.api
      .accept(this.selected.id)
      .subscribe({
        next: () => this.done('Pedido aceptado.'),
        error: (e) => this.fail(e),
      });
  }
  reject() {
    if (!this.selected || !confirm('¿Rechazar este pedido?')) return;
    const reason = prompt(
      'Motivo: OUT_OF_STOCK, PRODUCT_NOT_AVAILABLE, CUSTOMER_NOT_FOUND, CURRENT_ACCOUNT_REJECTED, INVALID_ORDER u OTHER',
      'OTHER',
    );
    if (!reason) return;
    const message = prompt('Detalle del rechazo', '') || '';
    this.processing = true;
    this.api
      .reject(this.selected.id, reason, message)
      .subscribe({
        next: () => this.done('Pedido rechazado.'),
        error: (e) => this.fail(e),
      });
  }
  link() {
    if (!this.selected || !this.clientId) return;
    this.processing = true;
    this.api
      .linkClient(this.selected.id, this.clientId)
      .subscribe({
        next: () => this.done('Cliente vinculado.'),
        error: (e) => this.fail(e),
      });
  }
  convert() {
    if (
      !this.selected ||
      !this.canConvert() ||
      !confirm(
        '¿Generar la venta? Se descontará stock y se aplicará el medio de pago seleccionado.',
      )
    )
      return;
    this.processing = true;
    this.api
      .convert(this.selected.id, {
        clientId: this.clientId,
        puntoCajaId: this.puntoCajaId,
        medioPago:
          this.selected.paymentMethod === 'CURRENT_ACCOUNT'
            ? 'CUENTA_CORRIENTE'
            : this.isApprovedMercadoPago(this.selected)
              ? 'MERCADO_PAGO'
            : this.medioPago,
        tipoDocumento: this.tipoDocumento,
      })
      .subscribe({
        next: () => this.done('Venta generada correctamente.'),
        error: (e) => this.fail(e),
      });
  }
  canDecide() {
    return (
      !!this.selected &&
      ['PENDING_REVIEW', 'REVIEW_REQUIRED'].includes(this.selected.status)
    );
  }
  isCodDelivery(order: CloudOrderDetail | undefined = this.selected): boolean {
    return !!order && this.isGastronomy() && order.fulfillmentType === 'DELIVERY' && order.paymentMethod === 'PAY_AT_STORE';
  }
  isPrepaidDelivery(order: CloudOrderDetail | undefined = this.selected): boolean {
    return !!order && this.isGastronomy() && order.fulfillmentType === 'DELIVERY' && this.isApprovedMercadoPago(order);
  }
  deliveryStatus(order: CloudOrderDetail): string | undefined {
    return order.logisticsStatus || order.status;
  }
  dispatchPrepaidDelivery(): void {
    const order = this.selected;
    if (!order || !this.isPrepaidDelivery(order) || this.deliveryStatus(order) !== 'READY' || !this.codCourierId || this.codDispatching) return;
    this.codDispatching = true;
    this.gastronomy.dispatchPrepaidDelivery(order.id, this.codCourierId).subscribe({
      next: () => { this.codDispatching = false; this.toast.success('Pedido enviado a reparto.'); this.load(); this.open(order.id); },
      error: e => { this.codDispatching = false; this.toast.error(e?.error?.message || 'No se pudo enviar el pedido a reparto.'); },
    });
  }
  confirmPrepaidDelivery(): void {
    const order = this.selected;
    if (!order || !this.isPrepaidDelivery(order) || this.deliveryStatus(order) !== 'OUT_FOR_DELIVERY' || this.codCollecting) return;
    this.codCollecting = true;
    this.gastronomy.confirmPrepaidDelivery(order.id).subscribe({
      next: () => { this.codCollecting = false; this.toast.success('Entrega confirmada.'); this.load(); this.open(order.id); },
      error: e => { this.codCollecting = false; this.toast.error(e?.error?.message || 'No se pudo confirmar la entrega.'); },
    });
  }
  hasConventionalCodTicket(order: CloudOrderDetail | undefined = this.selected): boolean {
    return this.isCodDelivery(order)
      && this.codSettlementKnown
      && !!this.codOrder
      && this.isCodOrderReady(this.codOrder)
      && !this.codOrderLoading
      && !this.codOrderError
      && !this.codSettlement
      && !!order?.ticketId;
  }
  canCompleteHistoricalCodDelivery(order: CloudOrderDetail | undefined = this.selected): boolean {
    return this.hasConventionalCodTicket(order)
      && !!order
      && ['READY', 'OUT_FOR_DELIVERY'].includes(order.logisticsStatus || order.status)
      && !this.historicalFulfillmentCompleting
      && this.tokenService.hasPermission('VENTAS_CREAR');
  }
  canDispatchCod(order: CloudOrderDetail | undefined = this.selected): boolean {
    return this.isCodDelivery(order)
      && this.codSettlementKnown
      && !this.codSettlement
      && !!this.codOrder
      && this.isCodOrderReady(this.codOrder)
      && !this.codOrderLoading
      && !this.codOrderError
      && !order?.ticketId
      && !this.codSettlementLoading
      && !this.codSettlementError
      && !this.codDispatching
      && !!this.codCourierId
      && !!this.clientId
      && !!this.codTipoDocumento
      && this.tokenService.hasPermission('VENTAS_CREAR');
  }
  canConfirmCodCollection(order: CloudOrderDetail | undefined = this.selected): boolean {
    return this.isCodDelivery(order)
      && (order!.logisticsStatus || order!.status) === 'OUT_FOR_DELIVERY'
      && this.codSettlementKnown
      && !this.codSettlementLoading
      && !this.codSettlementError
      && this.codSettlement?.status === 'ASSIGNED'
      && Number.isFinite(this.codSettlement.expectedAmount)
      && this.codSettlement.expectedAmount > 0
      && !this.codCollecting
      && this.tokenService.hasPermission('VENTAS_CREAR');
  }
  canRemitCodCash(order: CloudOrderDetail | undefined = this.selected): boolean {
    return this.isCodDelivery(order)
      && this.codSettlementKnown
      && !this.codSettlementLoading
      && !this.codSettlementError
      && this.codSettlement?.status === 'CASH_COLLECTED_PENDING_REMITTANCE'
      && this.codSettlement.collectedAmount !== null
      && Number.isFinite(this.codSettlement.collectedAmount)
      && this.codSettlement.collectedAmount > 0
      && !!this.puntoCajaId
      && this.cajaAbierta
      && !this.codRemitting
      && this.tokenService.hasPermission('VENTAS_CREAR');
  }
  hasCodDispatchPermission(): boolean {
    return this.tokenService.hasPermission('VENTAS_CREAR');
  }
  codStatusLabel(status: string): string {
    return ({
      ASSIGNED: 'En camino · pendiente de cobro',
      CASH_COLLECTED_PENDING_REMITTANCE: 'Cobrado por cadete · pendiente de rendiciÃ³n',
      REMITTED: 'Rendido en caja',
    } as Record<string, string>)[status] || status;
  }
  dispatchCod() {
    const order = this.selected;
    if (!order || !this.canDispatchCod(order)) return;
    const requestVersion = this.detailRequestVersion;
    const cloudOrderId = order.id;
    this.codDispatching = true;
    this.gastronomy.dispatchDeliveryCash(cloudOrderId, {
      courierId: this.codCourierId!,
      tipoDocumento: this.codTipoDocumento,
      clientId: this.clientId!,
    }).subscribe({
      next: () => {
        this.codDispatching = false;
        if (!this.isCurrentSelection(cloudOrderId, requestVersion)) return;
        this.toast.success('Pedido despachado con cadete.');
        this.notifications.refreshNow();
        this.load();
        this.open(cloudOrderId);
      },
      error: (e) => {
        this.codDispatching = false;
        if (!this.isCurrentSelection(cloudOrderId, requestVersion)) return;
        this.toast.error(e?.error?.message || 'No se pudo despachar el pedido con cadete.');
        this.open(cloudOrderId);
      },
    });
  }
  completeHistoricalCodDelivery() {
    const order = this.selected;
    if (!order || !this.canCompleteHistoricalCodDelivery(order) || !order.gastronomyOrderId) return;
    if (!confirm(`¿Confirmar la entrega del pedido ya facturado${order.ticketId ? ` · Ticket #${order.ticketId}` : ''}?`)) return;
    const requestVersion = this.detailRequestVersion;
    this.historicalFulfillmentCompleting = true;
    this.gastronomy.completeHistoricalInvoicedFulfillment(order.gastronomyOrderId).subscribe({
      next: () => {
        this.historicalFulfillmentCompleting = false;
        if (!this.isCurrentSelection(order.id, requestVersion)) return;
        this.toast.success('Entrega logística confirmada.');
        this.notifications.refreshNow();
        this.load();
        this.open(order.id);
      },
      error: (error) => {
        this.historicalFulfillmentCompleting = false;
        if (!this.isCurrentSelection(order.id, requestVersion)) return;
        this.toast.error(error?.error?.message || 'No se pudo confirmar la entrega del pedido ya facturado.');
        this.open(order.id);
      },
    });
  }
  confirmCodCollection() {
    const order = this.selected;
    const settlement = this.codSettlement;
    if (!order || !settlement || !this.canConfirmCodCollection(order)) return;
    const courier = settlement.courierName || 'el cadete asignado';
    const amount = new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS' }).format(settlement.expectedAmount);
    if (!confirm(`¿Confirmar que ${courier} cobró ${amount}?`)) return;

    const requestVersion = this.detailRequestVersion;
    const cloudOrderId = order.id;
    this.codCollecting = true;
    this.gastronomy.collectDeliveryCash(settlement.id, { amount: settlement.expectedAmount }).subscribe({
      next: () => {
        this.codCollecting = false;
        if (!this.isCurrentSelection(cloudOrderId, requestVersion)) return;
        this.toast.success('Cobro del cadete confirmado.');
        this.notifications.refreshNow();
        this.load();
        this.open(cloudOrderId);
      },
      error: (e) => {
        this.codCollecting = false;
        if (!this.isCurrentSelection(cloudOrderId, requestVersion)) return;
        this.toast.error(e?.error?.message || 'No se pudo confirmar el cobro del cadete.');
        this.open(cloudOrderId);
      },
    });
  }
  remitCodCash() {
    const order = this.selected;
    const settlement = this.codSettlement;
    const punto = this.puntosCaja.find((item) => item.id === this.puntoCajaId);
    if (!order || !settlement || !punto || !this.canRemitCodCash(order)) return;
    const courier = settlement.courierName || 'el cadete asignado';
    const amount = new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS' }).format(settlement.collectedAmount!);
    if (!confirm(`¿Confirmás que recibiste ${amount} del cadete ${courier} en la Caja ${punto.nombre}?`)) return;

    const requestVersion = this.detailRequestVersion;
    const cloudOrderId = order.id;
    this.codRemitting = true;
    this.gastronomy.remitDeliveryCash(settlement.id, { puntoCajaId: punto.id }).subscribe({
      next: () => {
        this.codRemitting = false;
        if (!this.isCurrentSelection(cloudOrderId, requestVersion)) return;
        this.toast.success('Rendición registrada en Caja.');
        this.notifications.refreshNow();
        this.cambiarPuntoCaja();
        this.load();
        this.open(cloudOrderId);
      },
      error: (e) => {
        this.codRemitting = false;
        if (!this.isCurrentSelection(cloudOrderId, requestVersion)) return;
        this.toast.error(e?.error?.message || 'No se pudo registrar la rendición en Caja.');
        this.cambiarPuntoCaja();
        this.open(cloudOrderId);
      },
    });
  }
  private loadCodCouriers(order: CloudOrderDetail, requestVersion: number) {
    this.gastronomy.couriers().subscribe({
      next: (couriers) => {
        if (!this.isCurrentSelection(order.id, requestVersion)) return;
        this.codCouriers = couriers.filter((courier) => courier.webEnabled === true);
        if (!this.codCouriers.some((courier) => courier.id === this.codCourierId)) {
          this.codCourierId = this.codCouriers.length === 1 ? this.codCouriers[0].id : undefined;
        }
      },
      error: () => {
        if (this.isCurrentSelection(order.id, requestVersion)) this.toast.error('No se pudieron cargar los cadetes activos.');
      },
    });
  }
  private resolveCodDefaultClient(order: CloudOrderDetail, requestVersion: number) {
    if (order.localClientId || this.clientId || this.codDefaultClient || this.codDefaultClientLoading) return;
    this.codDefaultClientLoading = true;
    this.clientService.getClientByCuit('0').subscribe({
      next: (client) => {
        if (!this.isCurrentSelection(order.id, requestVersion)) return;
        this.codDefaultClientLoading = false;
        if (!client?.id || client.cuit?.trim() !== '0') {
          this.codDefaultClientError = true;
          this.toast.error('No se encontró el cliente Consumidor Final configurado.');
          return;
        }
        this.codDefaultClient = {
          id: client.id,
          name: [client.name, client.lastName].filter(Boolean).join(' ') || 'Consumidor Final',
          document: client.cuit,
          currentAccountEnabled: false,
        };
        this.clientId = client.id;
      },
      error: () => {
        if (!this.isCurrentSelection(order.id, requestVersion)) return;
        this.codDefaultClientLoading = false;
        this.codDefaultClientError = true;
        this.toast.error('No se pudo obtener el cliente Consumidor Final.');
      },
    });
  }
  private initializeCod(order: CloudOrderDetail, requestVersion: number) {
    this.loadCodCouriers(order, requestVersion);
    this.resolveCodDefaultClient(order, requestVersion);
    if (!this.codOrder && !this.codOrderLoading) this.loadCodOrder(order, requestVersion);
    if (!this.codSettlementKnown && !this.codSettlementLoading) this.loadCodSettlement(order, requestVersion);
  }
  isCodOrderReady(order: GastronomyOrderResponse | undefined = this.codOrder): boolean {
    const active = order?.items.filter(item => !item.cancelled) ?? [];
    return order?.status === 'READY' && active.length > 0 && active.every(item => item.kitchenSentAt !== null && item.preparationStatus === 'READY');
  }
  private loadCodOrder(order: CloudOrderDetail, requestVersion: number): void {
    if (!order.gastronomyOrderId) { this.codOrderError = true; return; }
    this.codOrderLoading = true;
    this.gastronomy.getOrder(order.gastronomyOrderId).subscribe({
      next: gastronomyOrder => { if (!this.isCurrentSelection(order.id, requestVersion)) return; this.codOrder = gastronomyOrder; this.codOrderLoading = false; },
      error: () => { if (!this.isCurrentSelection(order.id, requestVersion)) return; this.codOrderLoading = false; this.codOrderError = true; this.toast.error('No se pudo verificar la preparación de la comanda.'); },
    });
  }
  private loadCodSettlement(order: CloudOrderDetail, requestVersion: number) {
    this.codSettlementLoading = true;
    this.gastronomy.getDeliveryCashSettlementByCloudOrder(order.id).subscribe({
      next: (settlement) => {
        if (!this.isCurrentSelection(order.id, requestVersion)) return;
        this.codSettlement = settlement;
        this.codSettlementKnown = true;
        this.codSettlementLoading = false;
      },
      error: (error) => {
        if (!this.isCurrentSelection(order.id, requestVersion)) return;
        this.codSettlementLoading = false;
        this.codSettlementKnown = true;
        if (error?.status === 404) {
          this.codSettlement = undefined;
          return;
        }
        this.codSettlementError = true;
        this.toast.error('No se pudo verificar el estado del despacho contra entrega.');
      },
    });
  }
  private resetCodState(preserveSelections = false) {
    if (!preserveSelections) {
      this.codCourierId = undefined;
      this.codDefaultClient = undefined;
    }
    this.codSettlement = undefined;
    this.codOrder = undefined;
    this.codOrderLoading = false;
    this.codOrderError = false;
    this.codSettlementKnown = false;
    this.codSettlementLoading = false;
    this.codSettlementError = false;
    this.codDispatching = false;
    this.historicalFulfillmentCompleting = false;
    this.codCollecting = false;
    this.codRemitting = false;
    this.codDefaultClientLoading = false;
    this.codDefaultClientError = false;
  }
  private isCurrentSelection(id: number, requestVersion: number): boolean {
    return this.detailRequestVersion === requestVersion && this.selected?.id === id;
  }
  logistics(status: 'PREPARING' | 'READY' | 'DELIVERED', message: string) {
    if (!this.selected) return;
    this.processing = true;
    this.api
      .logisticsStatus(this.selected.id, status)
      .subscribe({
        next: () => this.done(message),
        error: (e) => this.fail(e),
      });
  }
  label(s: string) {
    return (
      (
        {
          PENDING_REVIEW: 'Pendiente',
          REVIEW_REQUIRED: 'Requiere revisión',
          ACCEPTED: 'Aceptado',
          REJECTED: 'Rechazado',
          CONVERTED_TO_SALE: 'Venta generada',
          PREPARING: 'Preparando',
          READY: 'Listo para retirar',
          READY_FOR_PICKUP: 'Listo para retirar',
          OUT_FOR_DELIVERY: 'En camino',
          PICKED_UP: 'Retirado',
          DELIVERED: 'Entregado',
        } as Record<string, string>
      )[s] || s
    );
  }
  private done(m: string) {
    this.processing = false;
    this.toast.success(m);
    this.notifications.refreshNow();
    const id = this.selected?.id;
    this.load();
    if (id) this.open(id);
  }
  private fail(e: any) {
    this.loading = false;
    this.processing = false;
    const code = e?.error?.error;
    this.toast.error(
      code === 'CASH_REGISTER_CLOSED'
        ? 'No hay una caja abierta. Abrí una caja antes de convertir el pedido en venta.'
        : e?.error?.message || 'No se pudo completar la operación.',
    );
  }
}
