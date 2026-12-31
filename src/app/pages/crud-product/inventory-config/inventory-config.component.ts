import { CommonModule } from '@angular/common';
import { Component, Inject, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import {
  MAT_DIALOG_DATA,
  MatDialogModule,
  MatDialog,
  MatDialogRef,
} from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatTabsModule } from '@angular/material/tabs';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ToastrService } from 'ngx-toastr';
import { DialogGenericComponent } from '../../../shared/genericsComponents/dialog-generic/dialog-generic.component';
import { catchError, concatMap, finalize, forkJoin, from, of, toArray } from 'rxjs';
import {
  ProductPresentationRequest,
  ProductSaleConfiguration,
  UnitOfMeasure,
  VariantAttribute,
  VariantAttributeValue,
} from '../../../interfaces/inventory';
import { InventoryService } from '../../../services/inventory.service';
import {
  baseUnitRequest,
  bulkDraftErrors,
  bulkVariantDrafts,
  BulkVariantDraft,
  inventoryBaseFormState,
  InventoryBaseFormState,
} from './inventory-config.utils';

@Component({
  selector: 'app-inventory-config',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSelectModule,
    MatSlideToggleModule,
    MatTabsModule,
    MatTooltipModule,
  ],
  templateUrl: './inventory-config.component.html',
  styleUrl: './inventory-config.component.css',
})
export class InventoryConfigComponent implements OnInit {
  units: UnitOfMeasure[] = [];
  config: ProductSaleConfiguration | null = null;
  attributes: VariantAttribute[] = [];
  values: Record<number, VariantAttributeValue[]> = {};
  loading = true;
  saving = false;
  base: InventoryBaseFormState = {
    unitId: null as number | null,
    stockQuantity: 0,
    minimumStock: 0,
    fractionable: false,
    variantStockManaged: false,
  };
  presentation: ProductPresentationRequest = {
    name: '',
    unitId: 0,
    conversionFactor: 1,
    purchaseEnabled: false,
    saleEnabled: true,
    defaultSale: false,
    barcode: null,
    salePrice: null,
    purchasePrice: null,
  };
  variant = {
    sku: '',
    barcode: '',
    stock: 0,
    salePrice: null as number | null,
    purchasePrice: null as number | null,
    selected: {} as Record<number, number | null>,
  };
  newAttribute = '';
  newValue: Record<number, string> = {};
  bulkSelected: Record<number, number[]> = {};
  bulkDrafts: BulkVariantDraft[] = [];
  bulkVisible = false;
  editingVariantId: number | null = null;
  editingAttributeId: number | null = null;
  editingAttributeName = '';
  editingValueId: number | null = null;
  editingValueText = '';
  editingVariant = {
    sku: '',
    barcode: '',
    stock: 0,
    salePrice: null as number | null,
    purchasePrice: null as number | null,
    attributes: {} as Record<string, string>,
  };
  constructor(
    @Inject(MAT_DIALOG_DATA)
    public data: {
      productId: number;
      productName: string;
    },
    private api: InventoryService,
    private toast: ToastrService,
    private dialog: MatDialog,
    public ref: MatDialogRef<InventoryConfigComponent>,
  ) {}
  ngOnInit() {
    this.reload();
  }
  reload() {
    this.loading = true;
    forkJoin({
      units: this.api.getUnits(),
      config: this.api.getSaleConfiguration(this.data.productId),
      attributes: this.api.getAttributes(),
    }).subscribe({
      next: (r) => {
        this.units = r.units.map((unit) => ({ ...unit, id: Number(unit.id) }));
        this.config = r.config;
        this.attributes = r.attributes;
        this.base = inventoryBaseFormState(r.config);
        this.loadValues();
        this.loading = false;
      },
      error: (e) => {
        this.loading = false;
        this.showError(e, 'No se pudo cargar la configuración del producto.');
      },
    });
  }
  loadValues() {
    this.attributes.forEach((a) =>
      this.api
        .getAttributeValues(a.id)
        .subscribe((v) => (this.values[a.id] = v)),
    );
  }
  saveBase() {
    const request = baseUnitRequest(this.base);
    if (!request || this.saving) return;
    this.saving = true;
    this.api
      .updateBaseUnit(this.data.productId, request)
      .pipe(finalize(() => (this.saving = false)))
      .subscribe({
        next: () => {
          const stock = Math.max(0, Number(this.base.stockQuantity));
          const stockMin = Math.max(0, Number(this.base.minimumStock));
          this.toast.success('Unidad y stock actualizados correctamente.');
          this.ref.close({ changed: true, availableStock: stock, minimumStock: stockMin });
        },
        error: (e) => {
          this.showError(e, 'No se pudo guardar la unidad base.');
        },
      });
  }
  addPresentation() {
    if (
      !this.presentation.name.trim() ||
      !this.presentation.unitId ||
      this.presentation.conversionFactor <= 0
    )
      return;
    this.saving = true;
    this.api
      .createPresentation(this.data.productId, this.presentation)
      .subscribe({
        next: () => {
          this.saving = false;
          this.toast.success('Presentación agregada.');
          this.presentation = {
            name: '',
            unitId: 0,
            conversionFactor: 1,
            purchaseEnabled: false,
            saleEnabled: true,
            defaultSale: false,
            barcode: null,
            salePrice: null,
            purchasePrice: null,
          };
          this.reload();
        },
        error: (e) => {
          this.saving = false;
          this.showError(e, 'No se pudo agregar la presentación.');
        },
      });
  }
  deletePresentation(id: number) {
    this.api.deletePresentation(id).subscribe({
      next: () => {
        this.toast.success('Presentación desactivada.');
        this.reload();
      },
      error: (e) => this.showError(e, 'No se pudo desactivar la presentación.'),
    });
  }
  createAttribute() {
    if (!this.newAttribute.trim()) return;
    this.api.createAttribute(this.newAttribute).subscribe({
      next: () => {
        this.newAttribute = '';
        this.reload();
      },
      error: (e) => this.showError(e, 'No se pudo crear el atributo.'),
    });
  }
  createValue(attributeId: number) {
    const value = this.newValue[attributeId]?.trim();
    if (!value) return;
    this.api.createAttributeValue(attributeId, value).subscribe({
      next: () => {
        this.newValue[attributeId] = '';
        this.loadValues();
      },
      error: (e) => this.showError(e, 'No se pudo crear el valor.'),
    });
  }
  editAttribute(attribute: VariantAttribute) {
    this.editingAttributeId = attribute.id;
    this.editingAttributeName = attribute.name;
  }
  saveAttribute(attributeId: number) {
    const name = this.editingAttributeName.trim();
    if (!name) return;
    this.api.updateAttribute(attributeId, name).subscribe({
      next: () => {
        this.editingAttributeId = null;
        this.editingAttributeName = '';
        this.reload();
      },
      error: (e) => this.showError(e, 'No se pudo editar el atributo.'),
    });
  }
  cancelAttributeEdit() {
    this.editingAttributeId = null;
    this.editingAttributeName = '';
  }
  deleteAttribute(attribute: VariantAttribute) {
    this.confirmDeletion(`¿Eliminar el atributo ${attribute.name}?`, () =>
      this.api.deleteAttribute(attribute.id).subscribe({
        next: () => {
          this.toast.success('Atributo eliminado.');
          this.reload();
        },
        error: (e) => this.showError(e, 'No se pudo eliminar el atributo.'),
      }),
    );
  }
  editValue(value: VariantAttributeValue) {
    this.editingValueId = value.id;
    this.editingValueText = value.value;
  }
  saveValue(attributeId: number, valueId: number) {
    const value = this.editingValueText.trim();
    if (!value) return;
    this.api.updateAttributeValue(attributeId, valueId, value).subscribe({
      next: () => {
        this.editingValueId = null;
        this.editingValueText = '';
        this.loadValues();
      },
      error: (e) => this.showError(e, 'No se pudo editar el valor.'),
    });
  }
  cancelValueEdit() {
    this.editingValueId = null;
    this.editingValueText = '';
  }
  deleteValue(attributeId: number, value: VariantAttributeValue) {
    this.confirmDeletion(`¿Eliminar el valor ${value.value}?`, () =>
      this.api.deleteAttributeValue(attributeId, value.id).subscribe({
        next: () => {
          this.toast.success('Valor eliminado.');
          this.loadValues();
        },
        error: (e) => this.showError(e, 'No se pudo eliminar el valor.'),
      }),
    );
  }
  private confirmDeletion(message: string, confirmedAction: () => void) {
    this.dialog.open(DialogGenericComponent, {
      width: '430px',
      maxWidth: '94vw',
      data: { state: 'Eliminar', icon: 'warning', message },
    }).afterClosed().subscribe((confirmed) => {
      if (confirmed === true) confirmedAction();
    });
  }
  addVariant() {
    const ids = Object.values(this.variant.selected).filter(
      (id): id is number => !!id,
    );
    if (!this.variant.sku.trim() || !ids.length) return;
    this.saving = true;
    this.api
      .createVariant(this.data.productId, {
        sku: this.variant.sku,
        barcode: this.variant.barcode || null,
        stock: Number(this.variant.stock),
        salePrice: this.variant.salePrice,
        purchasePrice: this.variant.purchasePrice,
        attributeValueIds: ids,
      })
      .subscribe({
        next: () => {
          this.saving = false;
          this.toast.success('Variante agregada.');
          this.variant = {
            sku: '',
            barcode: '',
            stock: 0,
            salePrice: null,
            purchasePrice: null,
            selected: {},
          };
          this.reload();
        },
        error: (e) => {
          this.saving = false;
          this.showError(e, 'No se pudo crear la variante.');
        },
      });
  }
  toggleBulkValue(attributeId: number, valueId: number, checked: boolean) {
    const current = this.bulkSelected[attributeId] || [];
    this.bulkSelected[attributeId] = checked
      ? [...new Set([...current, valueId])]
      : current.filter((id) => id !== valueId);
  }
  generateBulkVariants() {
    this.bulkDrafts = bulkVariantDrafts(
      this.attributes, this.values, this.bulkSelected, this.config?.variants || [],
    );
    this.bulkVisible = true;
    if (!this.bulkDrafts.length) this.toast.info('No hay combinaciones nuevas para generar con los valores seleccionados.');
  }
  saveBulkVariants() {
    if (!this.bulkDrafts.length || this.saving) return;
    const errors = bulkDraftErrors(this.bulkDrafts);
    this.bulkDrafts.forEach((draft, index) => (draft.error = errors[index] || undefined));
    if (errors.some(Boolean)) {
      this.toast.error('Corregí las filas marcadas antes de guardar.');
      return;
    }
    this.saving = true;
    from(this.bulkDrafts).pipe(
      concatMap((draft) => this.api.createVariant(this.data.productId, {
        sku: draft.sku.trim(), barcode: draft.barcode.trim() || null,
        stock: Number(draft.stock), salePrice: draft.salePrice, purchasePrice: draft.purchasePrice,
        attributeValueIds: draft.attributeValueIds,
      }).pipe(catchError((error) => {
        draft.error = error?.error?.message || error?.error?.error || 'No se pudo guardar esta variante.';
        return of(null);
      }))),
      toArray(), finalize(() => (this.saving = false)),
    ).subscribe(() => {
      const failed = this.bulkDrafts.filter((draft) => draft.error);
      if (failed.length) {
        this.toast.error(`${failed.length} variante(s) no se pudieron guardar. Revisá las filas marcadas.`);
        return;
      }
      this.toast.success('Variantes creadas correctamente.');
      this.bulkDrafts = [];
      this.bulkVisible = false;
      this.reload();
    });
  }
  deleteVariant(id: number) {
    this.api.deleteVariant(id).subscribe({
      next: () => {
        this.toast.success('Variante desactivada.');
        this.reload();
      },
      error: (e) => this.showError(e, 'No se pudo desactivar la variante.'),
    });
  }
  editVariant(variant: NonNullable<ProductSaleConfiguration['variants']>[number]) {
    this.editingVariantId = variant.id;
    this.editingVariant = {
      sku: variant.sku,
      barcode: variant.barcode || '',
      stock: Number(variant.stock),
      salePrice: variant.salePrice ?? null,
      purchasePrice: variant.purchasePrice ?? null,
      attributes: { ...variant.attributes },
    };
  }
  updateAttribute(attributeName: string, valueId: number) {
    const value = this.values[this.attributes.find((attribute) => attribute.name === attributeName)?.id || 0]
      ?.find((item) => item.id === valueId);
    if (value) this.editingVariant.attributes[attributeName] = value.value;
  }
  cancelEditVariant() {
    this.editingVariantId = null;
  }
  saveVariant() {
    if (this.editingVariantId == null || this.saving) return;
    const attributeValueIds = Object.entries(this.editingVariant.attributes).map(
      ([attributeName, value]) => {
        const attribute = this.attributes.find((item) => item.name === attributeName);
        return attribute == null
          ? undefined
          : this.values[attribute.id]?.find((item) => item.value === value)?.id;
      },
    );
    if (!attributeValueIds.length || attributeValueIds.some((id) => id == null)) {
      this.toast.error('No se pudieron identificar los atributos de la variante. Recargá e intentá nuevamente.');
      return;
    }
    this.saving = true;
    this.api.updateVariant(this.editingVariantId, {
      sku: this.editingVariant.sku,
      barcode: this.editingVariant.barcode || null,
      stock: Number(this.editingVariant.stock),
      salePrice: this.editingVariant.salePrice,
      purchasePrice: this.editingVariant.purchasePrice,
      attributeValueIds: attributeValueIds as number[],
    }).pipe(finalize(() => (this.saving = false))).subscribe({
      next: () => {
        this.toast.success('Variante actualizada.');
        this.editingVariantId = null;
        this.reload();
      },
      error: (e) => this.showError(e, 'No se pudo actualizar la variante.'),
    });
  }
  reactivateVariant(variant: NonNullable<ProductSaleConfiguration['variants']>[number]) {
    const attributeValueIds = this.attributeValueIds(variant.attributes);
    if (!attributeValueIds) return;
    this.saving = true;
    this.api.updateVariant(variant.id, {
      sku: variant.sku, barcode: variant.barcode || null, stock: Number(variant.stock),
      salePrice: variant.salePrice, purchasePrice: variant.purchasePrice,
      attributeValueIds, active: true,
    }).pipe(finalize(() => (this.saving = false))).subscribe({
      next: () => { this.toast.success('Variante reactivada.'); this.reload(); },
      error: (e) => this.showError(e, 'No se pudo reactivar la variante.'),
    });
  }
  equivalence(p: any) {
    return `1 ${p.name} = ${p.baseQuantityPerPresentation} ${this.config?.unit?.symbol || 'un.'}`;
  }
  attributesLabel(attributes: Record<string, string>): string {
    return Object.entries(attributes)
      .map(([name, value]) => `${name}: ${value}`)
      .join(' · ');
  }
  close(): void {
    this.ref.close();
  }
  private showError(e: any, fallback: string) {
    this.toast.error(e?.error?.message || e?.error?.error || fallback);
  }
  private attributeValueIds(attributes: Record<string, string>): number[] | null {
    const ids = Object.entries(attributes).map(([attributeName, value]) => {
      const attribute = this.attributes.find((item) => item.name === attributeName);
      return attribute == null ? undefined : this.values[attribute.id]?.find((item) => item.value === value)?.id;
    });
    if (!ids.length || ids.some((id) => id == null)) {
      this.toast.error('No se pudieron identificar los atributos de la variante. Recargá e intentá nuevamente.');
      return null;
    }
    return ids as number[];
  }
}
