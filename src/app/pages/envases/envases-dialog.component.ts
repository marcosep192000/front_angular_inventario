import { CommonModule } from '@angular/common';
import { Component, inject, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatTooltipModule } from '@angular/material/tooltip';
import { finalize, forkJoin, Observable, of, switchMap } from 'rxjs';
import { Client } from '../../interfaces/Client';
import { ProductPresentation } from '../../interfaces/inventory';
import { InventoryService } from '../../services/inventory.service';
import { ClientService } from '../../services/client.service';
import { Asociacion, EnvasesService, Prestamo, Responsable, Tipo } from './envases.service';

export interface DialogData {
  mode: 'Nuevo préstamo' | 'Registrar devolución' | 'Nuevo tipo' | 'Editar tipo' | 'Envases del producto';
  loan?: Prestamo;
  tipo?: Tipo;
  prestamos?: Prestamo[];
  personas?: Responsable[];
  tipos?: Tipo[];
  product?: { id: number; name: string };
}

@Component({
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatDialogModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatCheckboxModule,
    MatTooltipModule,
  ],
  templateUrl: './envases-dialog.component.html',
  styleUrl: './envases-dialog.component.css',
})
export class EnvasesDialog implements OnInit {
  data: DialogData = inject(MAT_DIALOG_DATA);
  ref = inject(MatDialogRef<EnvasesDialog>);
  api = inject(EnvasesService);
  private inventory = inject(InventoryService);
  private clients = inject(ClientService);
  private keys = new Map<string, string>();
  mode = this.data.mode;
  tipos = this.data.tipos ?? [];
  loan = this.data.loan;
  today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Argentina/Buenos_Aires' }).format(new Date());
  date = this.today;
  quantity: number | null = 1;
  typeId?: number;
  personId?: number;
  clientId?: number;
  source = 'existente';
  search = '';
  reference = '';
  phone = '';
  name = this.data.tipo?.name ?? '';
  description = this.data.tipo?.description ?? '';
  price = this.data.tipo?.replacement_value ?? null;
  days = this.data.tipo?.return_days ?? null;
  active = this.data.tipo?.active ?? true;
  customers: Client[] = [];
  links: Asociacion[] = [];
  presentations: ProductPresentation[] = [];
  presentationId = 0;
  loading = false;
  failed = false;
  saving = false;
  error = '';
  notice = '';

  ngOnInit() {
    if (this.data.product) this.loadLinks();
    else if (this.mode === 'Nuevo préstamo' && !this.people.length) this.source = 'nuevo';
  }

  get people() {
    const q = this.search.trim().toLowerCase();
    return (this.data.personas ?? []).filter((p) =>
      [p.display_name, p.phone, String(p.id)].some((v) => v?.toLowerCase().includes(q)),
    );
  }
  get matches() {
    const q = this.search.trim().toLowerCase();
    return this.customers.filter((c) =>
      [c.name + ' ' + (c.lastName || ''), c.tel, c.telefono, c.phone, String(c.id)].some((v) =>
        v?.toLowerCase().includes(q),
      ),
    );
  }
  get loans() {
    const q = this.search.trim().toLowerCase();
    return (this.data.prestamos ?? []).filter((l) =>
      (l.display_name + ' ' + l.type_name + ' ' + l.loan_id).toLowerCase().includes(q),
    );
  }
  get activeTypes() {
    return this.tipos.filter((t) => t.active);
  }
  get validQuantity() {
    return Number.isInteger(this.quantity) && Number(this.quantity) > 0;
  }
  get valid() {
    if (this.saving || this.loading || this.failed) return false;
    switch (this.mode) {
      case 'Nuevo préstamo':
        return (
          this.validQuantity &&
          !!this.typeId &&
          !!this.date &&
          this.date <= this.today &&
          (this.source === 'cliente'
            ? !!this.clientId
            : this.source === 'nuevo'
              ? !!this.reference.trim()
              : !!this.personId)
        );
      case 'Registrar devolución':
        return !!this.loan && this.validQuantity && Number(this.quantity) <= this.loan.pending;
      case 'Envases del producto':
        return !!this.typeId && this.validQuantity;
      default:
        return (
          !!this.name.trim() &&
          (this.price == null || this.price >= 0) &&
          (this.days == null || (this.days > 0 && Number.isInteger(this.days)))
        );
    }
  }
  changeSource() {
    this.search = '';
    this.error = '';
    this.failed = false;
    this.clientId = undefined;
    this.personId = undefined;
    if (this.source !== 'cliente' || this.customers.length) return;
    this.loading = true;
    this.clients
      .getClients()
      .pipe(finalize(() => (this.loading = false)))
      .subscribe({
        next: (customers) => (this.customers = customers),
        error: () => {
          this.failed = true;
          this.error = 'No se pudieron cargar los clientes.';
        },
      });
  }
  loadLinks() {
    this.loading = true;
    this.failed = false;
    this.error = '';
    const id = this.data.product!.id;
    forkJoin({
      config: this.inventory.getSaleConfiguration(id),
      types: this.api.tipos(),
      links: this.api.asociaciones(),
    })
      .pipe(finalize(() => (this.loading = false)))
      .subscribe({
        next: (r) => {
          this.presentations = r.config.presentations ?? [];
          this.tipos = r.types;
          this.links = r.links.filter((l) => l.product_id === id);
        },
        error: () => {
          this.failed = true;
          this.error = 'No se pudieron consultar las asociaciones.';
        },
      });
  }
  presentation(id: number | null) {
    return id ? this.presentations.find((p) => p.id === id)?.name || 'Presentación #' + id : 'Unidad base';
  }
  editLink(link: Asociacion) {
    this.typeId = link.type_id;
    this.presentationId = link.presentation_id ?? 0;
    this.quantity = link.quantity;
    this.active = link.active;
    this.notice = '';
  }

  // Una solicitud sin respuesta se reintenta con la misma clave, incluso si ya se creó el responsable.
  private post(path: Parameters<EnvasesService['registrar']>[0], body: object) {
    const signature = path + JSON.stringify(body);
    if (!this.keys.has(signature))
      this.keys.set(signature, crypto.getRandomValues(new Uint32Array(4)).join('-'));
    return this.api.registrar(path, body, this.keys.get(signature)!);
  }
  private request(): Observable<unknown> {
    switch (this.mode) {
      case 'Nuevo préstamo': {
        const person =
          this.source === 'existente'
            ? of({ id: this.personId })
            : this.post(
                'responsables',
                this.source === 'cliente'
                  ? { clientId: this.clientId }
                  : { reference: this.reference.trim(), phone: this.phone.trim() || null },
              );
        return person.pipe(
          switchMap((p) =>
            this.post('prestamos', {
              borrowerId: p.id,
              typeId: this.typeId,
              quantity: this.quantity,
              loanDate: this.date,
            }),
          ),
        );
      }
      case 'Registrar devolución':
        return this.post('devoluciones', { loanId: this.loan!.loan_id, quantity: this.quantity });
      case 'Envases del producto':
        return this.post('asociaciones', {
          productId: this.data.product!.id,
          presentationId: this.presentationId || null,
          typeId: this.typeId,
          quantity: this.quantity,
          active: this.active,
        });
      default: {
        const body = {
          name: this.name.trim(),
          description: this.description.trim() || null,
          replacementValue: this.price,
          returnDays: this.days,
          active: this.active,
        };
        return this.data.tipo ? this.api.editarTipo(this.data.tipo.id, body) : this.post('tipos', body);
      }
    }
  }
  save() {
    if (!this.valid || !this.api.activo()) return;
    this.error = '';
    this.notice = '';
    this.saving = true;
    this.ref.disableClose = true;
    this.request()
      .pipe(
        finalize(() => {
          this.saving = false;
          this.ref.disableClose = false;
        }),
      )
      .subscribe({
        next: () => {
          if (!this.data.product) {
            this.ref.close(true);
            return;
          }
          this.keys.clear();
          this.notice = 'Asociación guardada.';
          this.typeId = undefined;
          this.quantity = 1;
          this.active = true;
          this.loadLinks();
        },
        error: (err) => {
          this.error = err.error?.message || 'No se pudo completar la operación. Volvé a intentarlo.';
          if (err.status === 403)
            this.api.consultar().subscribe((on) => {
              if (!on) this.ref.close(true);
            });
        },
      });
  }
}
