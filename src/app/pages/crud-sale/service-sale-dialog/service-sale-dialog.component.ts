import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { toMoneyCents } from '../../../shared/utils/money';
import { TipoIva } from '../../../interfaces/tipo-iva';
import { ServiceCatalog } from '../../../interfaces/service-catalog';
import { ServiceCatalogService } from '../../../services/service-catalog.service';
export interface ServiceSaleDialogResult { descripcion: string; importe: string; tipoIva: TipoIva; }
@Component({ selector: 'app-service-sale-dialog', standalone: true, imports: [CommonModule, FormsModule, MatButtonModule, MatDialogModule, MatFormFieldModule, MatIconModule, MatInputModule, MatSelectModule, MatAutocompleteModule], templateUrl: './service-sale-dialog.component.html', styleUrl: './service-sale-dialog.component.css' })
export class ServiceSaleDialogComponent implements OnInit {
  value: ServiceSaleDialogResult = { descripcion: '', importe: '', tipoIva: 'EXENTO' }; attempted = false;
  query: string | ServiceCatalog | null = ''; services: ServiceCatalog[] = []; loading = true; loadError = false; manual = false;
  constructor(private readonly ref: MatDialogRef<ServiceSaleDialogComponent>, private readonly servicesApi: ServiceCatalogService) {}
  ngOnInit(): void { this.servicesApi.list().subscribe({ next: services => { this.services = services.filter(service => service.active); this.loading = false; }, error: () => { this.loading = false; this.loadError = true; } }); }
  displayService = (value: ServiceCatalog | string | null): string => typeof value === 'string' ? value : value?.name ?? '';
  get matches(): ServiceCatalog[] { const query = this.displayService(this.query).trim().toLowerCase(); return this.services.filter(service => !query || service.name.toLowerCase().includes(query)); }
  choose(service: ServiceCatalog): void { this.query = service; this.value = { descripcion: service.description?.trim() || service.name, importe: service.habitualPrice.toFixed(2).replace('.', ','), tipoIva: service.tipoIva as TipoIva }; }
  enableManual(): void { this.manual = true; this.query = ''; this.value = { descripcion: '', importe: '', tipoIva: 'EXENTO' }; }
  retry(): void { this.loading = true; this.loadError = false; this.ngOnInit(); }
  get valid(): boolean { const cents = toMoneyCents(this.value.importe); return !!this.value.descripcion.trim() && cents != null && cents > 0n; }
  confirm(): void { this.attempted = true; if (this.valid) this.ref.close({ ...this.value, descripcion: this.value.descripcion.trim() }); }
}
