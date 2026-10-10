import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  GastronomyOrderResponse,
  GastronomyGroup,
  GastronomyTable,
} from '../../interfaces/gastronomy';
import { GastronomyService } from '../../services/gastronomy.service';
import { ProductService } from '../../services/product.service';
@Component({
  selector: 'app-gastronomy-waiter',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `<main>
    <header>
      <b>PIXELS<br /><small>MOZO · SALÓN</small></b
      ><button (click)="load()">ACTUALIZAR</button>
    </header>
    <p *ngIf="loading">Cargando mesas…</p>
    <section *ngIf="error">
      <p>No pudimos cargar las mesas.</p>
      <button (click)="load()">REINTENTAR</button>
    </section>
    <section class="grid" *ngIf="!loading && !error && !order">
      <button class="table" *ngFor="let t of tables" (click)="select(t)">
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
      <button (click)="adding = false; back()">← VOLVER A MESAS</button>
      <h2>{{ order.tableName }} · COMANDA #{{ order.id }}</h2>
      <p>{{ order.status }} · {{ order.total | currency: 'ARS' }}</p>
      <article *ngFor="let i of order.items">
        <b>{{ i.quantity }} × {{ i.productName }}</b
        ><small *ngFor="let m of i.modifiers">+ {{ m.optionName }}</small
        ><small *ngIf="i.observation">{{ i.observation }}</small
        ><small>{{
          i.kitchenSentAt ? 'EN COCINA' : 'PENDIENTE DE ENVÍO'
        }}</small>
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
    `,
  ],
})
export class GastronomyWaiterComponent implements OnInit {
  tables: GastronomyTable[] = [];
  order?: GastronomyOrderResponse;
  loading = false;
  error = false;
  opening = false;
  adding = false;
  saving = false;
  sending = false;
  query = '';
  products: any[] = [];
  selected: any;
  qty = 1;
  observation = '';
  groups: GastronomyGroup[] = [];
  selections: Record<number, number[]> = {};
  groupErrors: Record<number, string> = {};
  constructor(
    private api: GastronomyService,
    private productApi: ProductService,
  ) {}
  ngOnInit() {
    this.load();
  }
  load() {
    this.loading = true;
    this.error = false;
    this.api.listTables().subscribe({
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
    if (t.occupied && t.orderId) return this.open(t.orderId);
    if (this.opening || !confirm(`¿Abrir una nueva comanda en ${t.name}?`))
      return;
    this.opening = true;
    this.api
      .createOrder({
        clientId: null,
        consumptionType: 'TABLE',
        tableId: t.id,
        observation: null,
      })
      .subscribe({
        next: (o) => {
          this.opening = false;
          this.order = o;
        },
        error: () => (this.opening = false),
      });
  }
  open(id: number) {
    this.resetForm();
    this.api.getOrder(id).subscribe((o) => (this.order = o));
  }
  back() {
    this.resetForm();
    this.order = undefined;
    this.load();
  }
  search() {
    this.productApi
      .searchForSale(this.query)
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
      .addOrderItem(this.order.id, {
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
}
