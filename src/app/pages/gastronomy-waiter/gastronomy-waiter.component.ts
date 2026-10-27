import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { Subscription, catchError, finalize, forkJoin, interval, of } from 'rxjs';
import { FormsModule } from '@angular/forms';
import {
  GastronomyOrderResponse,
  GastronomyBillRequest,
  GastronomyGroup,
  GastronomyTable,
  GastronomyWaiterReadyItem,
} from '../../interfaces/gastronomy';
import { WaiterApiService } from '../../services/waiter-api.service';
import { WaiterSessionService } from '../../services/waiter-session.service';
import { Router } from '@angular/router';
@Component({
  selector: 'app-gastronomy-waiter',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `<main>
    <header>
        <b>PIXELS<br /><small>MOZO · SALÓN</small></b
      ><span class="header-actions"><button class="header-action ready-counter" *ngIf="readyItems.length" (click)="showReady = !showReady">{{ readyItems.length }} LISTO{{ readyItems.length === 1 ? '' : 'S' }}</button><button class="header-action" (click)="load()">ACTUALIZAR</button><button class="header-action header-action--exit" (click)="logout()">SALIR</button></span>
    </header>
    <section class="ready-notices" *ngIf="readyItems.length && showReady">
      <b>PRODUCTOS LISTOS PARA ENTREGAR</b>
      <button *ngFor="let item of readyItems" class="ready-notice" [class.ready-notice--new]="newReadyItemIds.has(item.itemId)" (click)="open(item.orderId); showReady = false">
        <span>{{ item.tableName || 'COMANDA #' + item.orderId }}</span>
        <strong>{{ item.quantity }} Ã— {{ item.productName }}</strong>
      </button>
    </section>
    <p *ngIf="loading">Cargando mesas…</p>
    <section *ngIf="error">
      <p>No pudimos cargar las mesas.</p>
      <button (click)="load()">REINTENTAR</button>
    </section>
    <section class="grid" *ngIf="!loading && !error && !order">
      <button class="table" [class.table--occupied]="t.occupied" *ngFor="let t of tables" (click)="select(t)">
        <b>{{ t.name }}</b
        ><span>{{ t.occupied ? 'OCUPADA' : 'LIBRE' }}</span
        ><small *ngIf="t.occupied"
          >COMANDA #{{ t.orderId }}<br />{{
            t.orderTotal | currency: 'ARS'
          }}</small
        ><em>{{ t.occupied ? 'ABRIR' : 'ABRIR MESA' }}</em>
      </button>
    </section>
    <section *ngIf="order" class="order">
      <button class="back-action" (click)="adding = false; back()">← VOLVER A MESAS</button>
      <h2>{{ order.tableName }} · COMANDA #{{ order.id }}</h2>
      <p>{{ order.status }} · {{ order.total | currency: 'ARS' }}</p>
      <section class="bill-request" *ngIf="billRequest; else requestBillAction">
        <b>SOLICITUD DE CUENTA PENDIENTE</b><small>Esperando resolución en Salón.</small>
        <button [disabled]="billChanging" (click)="cancelBillRequest()">{{ billChanging ? 'CANCELANDO…' : 'CANCELAR SOLICITUD' }}</button>
      </section>
      <ng-template #requestBillAction><button class="bill-action" [disabled]="billChanging" (click)="requestBill()">{{ billChanging ? 'SOLICITANDO…' : 'SOLICITAR CUENTA' }}</button></ng-template>
      <article *ngFor="let i of order.items">
        <b>{{ i.quantity }} × {{ i.productName }}</b
        ><small *ngFor="let m of i.modifiers">+ {{ m.optionName }}</small
        ><small *ngIf="i.observation">{{ i.observation }}</small
        ><small>{{
          i.kitchenSentAt ? 'EN COCINA' : 'PENDIENTE DE ENVÍO'
        }}</small>
        <small class="item-status" [class.item-status--ready]="canDeliver(i)" [class.item-status--delivered]="!!i.deliveredAt">{{ itemStatus(i) }}</small>
        <button class="deliver-action" *ngIf="canDeliver(i)" [disabled]="isDelivering(i.id)" (click)="deliver(i)">{{ isDelivering(i.id) ? 'ENTREGANDO…' : 'ENTREGAR' }}</button>
       </article>
      <button *ngIf="!adding" (click)="adding = true">
        + AGREGAR PRODUCTO
      </button>
      <section *ngIf="adding">
        <input
          [(ngModel)]="query"
          (input)="search()"
          placeholder="Buscar producto..."
        /><button *ngFor="let p of products" (click)="choose(p)">
          {{ p.name }} · {{ p.salePrice | currency: 'ARS' }}
        </button>
        <div *ngIf="selected">
          <h3>{{ selected.name }}</h3>
          <section *ngFor="let group of groups">
            <b>{{ group.name }}</b><small *ngIf="group.required">Obligatorio</small>
            <small *ngIf="group.minSelections">Elegí al menos {{ group.minSelections }}</small>
            <button *ngFor="let option of group.options" (click)="toggle(group, option.id)" [disabled]="atMax(group) && !selectedIds(group).includes(option.id)">
              {{ selectedIds(group).includes(option.id) ? '✓ ' : '' }}{{ option.name }}
              <small *ngIf="option.priceAdjustment">+ {{ option.priceAdjustment | currency:'ARS' }}</small>
            </button>
            <small *ngIf="groupErrors[group.id]">{{ groupErrors[group.id] }}</small>
          </section>
          <button (click)="qty = qty > 1 ? qty - 1 : 1">−</button> {{ qty }}
          <button (click)="qty = qty + 1">+</button
          ><input [(ngModel)]="observation" placeholder="Observación" /><button
            [disabled]="saving"
            (click)="add()"
          >
            AGREGAR A COMANDA
          </button>
        </div>
      </section>
      <button *ngIf="pending()" [disabled]="sending" (click)="send()">
        ENVIAR A COCINA
      </button>
    </section>
  </main>`,
  styles: [
    `
      main {
        max-width: 680px;
        margin: auto;
        padding: 16px;
        font-family: Arial;
        min-height: 100vh;
        background: #f8fafc;
        color: #172033;
      }
      header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 14px 16px;
        margin: -16px -16px 18px;
        background: #102a43;
        color: #fff;
        border-radius: 0 0 16px 16px;
      }
      .grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
        gap: 12px;
      }
      .table,
      article {
        min-height: 150px;
        border: 0;
        border-radius: 16px;
        padding: 16px;
        text-align: left;
        background: #fff;
        color: #172033;
        border: 1px solid #cbd5e1;
        box-shadow: 0 3px 10px rgba(15, 23, 42, .12);
        display: flex;
        flex-direction: column;
        gap: 10px;
      }
      button,
      input {
        padding: 12px;
        border-radius: 10px;
        border: 0;
        margin: 4px 0;
      }
      button {
        background: #0f766e;
        color: white;
        font-weight: bold;
        min-height: 46px;
        cursor: pointer;
      }
      input {
        width: 100%;
        box-sizing: border-box;
      }
      .table b { font-size: 1.15rem; color: #0f172a; }
      .table span { color: #075985; font-weight: 800; }
      .table small, article small { color: #334155; font-size: .95rem; }
      .table em { color: #fff; background: #0f766e; padding: 10px; border-radius: 8px; text-align: center; font-weight: 800; }
      @media (max-width: 440px) { main { padding: 12px; } .grid { grid-template-columns: 1fr; } .table { min-height: 170px; } }
      :host { display: block; min-height: 100dvh; }
      main { max-width: 430px; padding: 16px; background: #f7f4ff; color: #2e1065; }
      header { gap: 10px; background: linear-gradient(135deg, #4c1d95, #7c3aed); box-shadow: 0 6px 20px rgba(76,29,149,.22); }
      header b { letter-spacing: .05em; }
      header small { font-size: .72rem; letter-spacing: .12em; }
      .header-actions { display: flex; gap: 6px; }
      .ready-counter { background: #15803d; }
      .ready-notices { display: grid; gap: 8px; margin: 0 0 16px; padding: 13px; border: 1px solid #c4b5fd; border-radius: 14px; background: #ede9fe; color: #4c1d95; }
      .ready-notices > b { font-size: .75rem; letter-spacing: .05em; }
      .ready-notice { display: grid; min-height: 0; gap: 3px; padding: 11px 12px; margin: 0; text-align: left; background: #fff; color: #4c1d95; }
      .ready-notice span { font-size: .75rem; font-weight: 800; }
      .ready-notice--new { border-color: #22c55e; background: #f0fdf4; animation: ready-pulse 1.1s ease-in-out 3; }
      @keyframes ready-pulse { 50% { transform: scale(1.015); box-shadow: 0 0 0 4px rgba(34,197,94,.18); } }
      button { min-height: 48px; background: #6d28d9; border: 1px solid transparent; transition: transform .15s ease, background .15s ease; }
      button:not(:disabled):active { transform: scale(.98); }
      .header-action { min-height: 40px; padding: 8px 10px; margin: 0; font-size: .7rem; background: rgba(255,255,255,.18); }
      .header-action--exit { background: rgba(46,16,101,.35); }
      .grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
      .table, article { border: 1px solid #ddd6fe; box-shadow: 0 4px 15px rgba(76,29,149,.10); }
      .table { min-height: 174px; padding: 16px 14px; }
      .table--occupied { border-color: #a78bfa; background: #faf8ff; }
      .table b { color: #4c1d95; }
      .table span { color: #6d28d9; }
      .table em { background: #6d28d9; }
      article { gap: 8px; }
      article b { color: #3b0764; font-size: 1.04rem; }
      .item-status { display: inline-flex; width: fit-content; margin-top: 3px; padding: 6px 9px; border-radius: 999px; color: #5b456f; background: #ede9fe; font-weight: 800; font-size: .74rem; letter-spacing: .02em; }
      .item-status--ready { color: #14532d; background: #dcfce7; box-shadow: inset 0 0 0 1px #86efac; }
      .item-status--delivered { color: #475569; background: #e2e8f0; }
      .deliver-action { margin-top: 4px; color: #fff; background: #15803d; box-shadow: 0 4px 10px rgba(21,128,61,.20); }
      .bill-request { display: grid; gap: 6px; margin: 4px 0 10px; padding: 12px; border: 1px solid #f59e0b; border-radius: 12px; color: #92400e; background: #fffbeb; }
      .bill-request small { color: #92400e; }.bill-request button { background: #b45309; }.bill-action { background: #7c3aed; }
      .back-action { background: #ede9fe; border-color: #c4b5fd; color: #5b21b6; }
      input { min-height: 48px; border: 1px solid #c4b5fd; }
      @media (max-width: 380px) { main { padding: 12px; } header { margin: -12px -12px 16px; padding: 12px; } .grid { gap: 9px; } .table { min-height: 160px; padding: 13px 11px; } .header-action { padding: 7px; font-size: .64rem; } }
    `,
  ],
})
export class GastronomyWaiterComponent implements OnInit, OnDestroy {
  tables: GastronomyTable[] = [];
  order?: GastronomyOrderResponse;
  loading = false;
  error = false;
  opening = false;
  adding = false;
  saving = false;
  sending = false;
  private readonly delivering = new Set<number>();
  query = '';
  products: any[] = [];
  selected: any;
  qty = 1;
  observation = '';
  groups: GastronomyGroup[] = [];
  selections: Record<number, number[]> = {};
  groupErrors: Record<number, string> = {};
  billRequest?: GastronomyBillRequest;
  billChanging = false;
  readyItems: GastronomyWaiterReadyItem[] = [];
  showReady = true;
  readonly newReadyItemIds = new Set<number>();
  private readonly seenReadyItemIds = new Set<number>();
  private readyItemsLoaded = false;
  private pollingReadyItems = false;
  private readyPolling?: Subscription;
  constructor(
    private api: WaiterApiService,
    private session: WaiterSessionService,
    private router: Router,
  ) {}
  ngOnInit() {
    this.load();
    this.pollReadyItems();
    this.readyPolling = interval(10_000).subscribe(() => this.pollReadyItems());
  }
  ngOnDestroy(): void { this.readyPolling?.unsubscribe(); }
  load() {
    this.loading = true;
    this.error = false;
    this.api.tables().subscribe({
      next: (x) => {
        this.tables = x.filter((t) => t.active);
        this.loading = false;
      },
      error: () => {
        this.error = true;
        this.loading = false;
      },
    });
  }
  select(t: GastronomyTable) {
    if (t.occupied) {
      if (t.orderId) this.open(t.orderId);
      return;
    }
    if (this.opening || !confirm(`¿Abrir una nueva comanda en ${t.name}?`))
      return;
    this.opening = true;
    this.api
      .openTable(t.id)
      .subscribe({
        next: (o) => {
          this.opening = false;
          this.order = o;
          this.billRequest = undefined;
        },
        error: () => (this.opening = false),
      });
  }
  open(id: number) {
    this.resetForm();
    forkJoin({ order: this.api.order(id), bill: this.api.billRequest(id).pipe(catchError(() => of(null))) })
      .subscribe(({ order, bill }) => { this.order = order; this.billRequest = bill ?? undefined; });
  }
  back() {
    this.resetForm();
    this.order = undefined;
    this.billRequest = undefined;
    this.load();
  }
  search() {
    this.api
      .products(this.query)
      .subscribe((x) => (this.products = x as any[]));
  }
  choose(p: any) {
    this.resetForm();
    this.selected = p;
    this.qty = 1;
    this.observation = '';
    this.groups = [];
    this.selections = {};
    this.groupErrors = {};
    this.api.groups(p.id).subscribe((groups) => (this.groups = groups));
  }
  selectedIds(group: GastronomyGroup) { return this.selections[group.id] || []; }
  atMax(group: GastronomyGroup) { return this.selectedIds(group).length >= group.maxSelections; }
  toggle(group: GastronomyGroup, optionId: number) { const current=this.selectedIds(group); if(current.includes(optionId)){this.selections[group.id]=current.filter(id=>id!==optionId);return;} if(group.selectionType==='SINGLE'){this.selections[group.id]=[optionId];return;} if(current.length<group.maxSelections)this.selections[group.id]=[...current,optionId]; }
  validSelections() { this.groupErrors={}; let ok=true; for(const group of this.groups){const count=this.selectedIds(group).length; const min=group.required?Math.max(1,group.minSelections):group.minSelections; if(count<min){this.groupErrors[group.id]=min===1?'Seleccioná una opción':`Elegí al menos ${min}`;ok=false;} else if(count>group.maxSelections){this.groupErrors[group.id]=`Podés elegir hasta ${group.maxSelections}`;ok=false;}} return ok; }
  add() {
    if (!this.order || !this.selected || this.saving || !this.validSelections()) return;
    this.saving = true;
    this.api
      .addItem(this.order.id, {
        productId: this.selected.id,
        variantId: null,
        presentationId: null,
        inputUnitId: null,
        quantity: this.qty,
        observation: this.observation,
        optionIds: Object.values(this.selections).flat(),
      })
      .subscribe({
        next: (o) => {
          this.order = o;
          this.adding = false;
          this.groups = []; this.selections = {}; this.groupErrors = {}; this.selected = undefined;
          this.saving = false;
        },
        error: () => (this.saving = false),
      });
  }
  pending() {
    return !!this.order?.items.some((i) => !i.kitchenSentAt);
  }
  itemStatus(item: GastronomyOrderResponse['items'][number]): string {
    if (item.deliveredAt) return 'ENTREGADO';
    if (!item.kitchenSentAt) return 'PENDIENTE DE ENVIO';
    if (item.preparationStatus === 'READY') return 'LISTO PARA ENTREGAR';
    return item.preparationStatus === 'IN_PREPARATION' ? 'EN PREPARACION' : 'PENDIENTE';
  }
  canDeliver(item: GastronomyOrderResponse['items'][number]): boolean { return !item.cancelled && !item.deliveredAt && item.preparationStatus === 'READY'; }
  isDelivering(itemId: number): boolean { return this.delivering.has(itemId); }
  deliver(item: GastronomyOrderResponse['items'][number]): void {
    if (!this.order || !this.canDeliver(item) || this.delivering.has(item.id)) return;
    const orderId = this.order.id;
    this.delivering.add(item.id);
    this.api.deliverItem(orderId, item.id).subscribe({
      next: () => { this.delivering.delete(item.id); this.removeReadyItem(item.id); this.open(orderId); },
      error: () => { this.delivering.delete(item.id); },
    });
  }
  requestBill(): void {
    if (!this.order || this.billRequest || this.billChanging) return;
    this.billChanging = true;
    this.api.requestBill(this.order.id).pipe(finalize(() => this.billChanging = false)).subscribe({ next: request => this.billRequest = request });
  }
  cancelBillRequest(): void {
    if (!this.billRequest || this.billChanging) return;
    this.billChanging = true;
    this.api.cancelBillRequest(this.billRequest.id).pipe(finalize(() => this.billChanging = false)).subscribe({ next: () => this.billRequest = undefined });
  }
  private pollReadyItems(): void {
    if (this.pollingReadyItems) return;
    this.pollingReadyItems = true;
    this.api.readyItems().pipe(finalize(() => this.pollingReadyItems = false)).subscribe({
      next: items => {
        const activeIds = new Set(items.map(item => item.itemId));
        if (this.readyItemsLoaded) {
          items.filter(item => !this.seenReadyItemIds.has(item.itemId)).forEach(item => this.newReadyItemIds.add(item.itemId));
        }
        activeIds.forEach(id => this.seenReadyItemIds.add(id));
        [...this.newReadyItemIds].filter(id => !activeIds.has(id)).forEach(id => this.newReadyItemIds.delete(id));
        this.readyItems = items;
        this.readyItemsLoaded = true;
      },
      error: () => { /* A temporary polling failure must not interrupt the mobile screen. */ },
    });
  }
  private removeReadyItem(itemId: number): void {
    this.readyItems = this.readyItems.filter(item => item.itemId !== itemId);
    this.newReadyItemIds.delete(itemId);
  }
  private resetForm() { this.query = ''; this.products = []; this.selected = undefined; this.qty = 1; this.observation = ''; this.groups = []; this.selections = {}; this.groupErrors = {}; }
  send() {
    if (!this.order || this.sending) return;
    this.sending = true;
    this.api.sendToKitchen(this.order.id).subscribe({
      next: (o) => {
        this.order = o;
        this.sending = false;
      },
      error: () => (this.sending = false),
    });
  }
  logout() { this.readyPolling?.unsubscribe(); this.api.logout().subscribe({ complete: () => { this.session.clear(); this.router.navigateByUrl('/mozo/login'); }, error: () => { this.session.clear(); this.router.navigateByUrl('/mozo/login'); } }); }
}
