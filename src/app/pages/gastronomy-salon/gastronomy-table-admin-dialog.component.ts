import { CommonModule } from '@angular/common';
import { Component, Inject, OnInit } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { ToastrService } from 'ngx-toastr';
import { finalize } from 'rxjs';

import { GastronomyTable, GastronomyTableRequest } from '../../interfaces/gastronomy';
import { GastronomyService } from '../../services/gastronomy.service';

export interface GastronomyTableAdminDialogData {
  refreshSalon: () => void;
}

@Component({
  selector: 'app-gastronomy-table-admin-dialog',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSlideToggleModule,
  ],
  templateUrl: './gastronomy-table-admin-dialog.component.html',
  styleUrl: './gastronomy-table-admin-dialog.component.css',
})
export class GastronomyTableAdminDialogComponent implements OnInit {
  tables: GastronomyTable[] = [];
  loading = true;
  saving = false;
  deletingId: number | null = null;
  editing: GastronomyTable | null = null;
  showForm = false;
  form = this.fb.group({
    name: ['', [Validators.required, Validators.maxLength(100)]],
    sortOrder: [0, [Validators.required, Validators.min(0)]],
    active: [true],
  });

  constructor(
    private readonly fb: FormBuilder,
    private readonly gastronomyService: GastronomyService,
    private readonly toastr: ToastrService,
    private readonly dialogRef: MatDialogRef<GastronomyTableAdminDialogComponent>,
    @Inject(MAT_DIALOG_DATA) private readonly data: GastronomyTableAdminDialogData,
  ) {}

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading = true;
    this.gastronomyService.listTables().pipe(finalize(() => this.loading = false)).subscribe({
      next: tables => this.tables = tables,
      error: () => {
        this.tables = [];
        this.toastr.error('No se pudieron cargar las mesas.');
      },
    });
  }

  newTable(): void {
    this.editing = null;
    this.showForm = true;
    this.form.reset({ name: '', sortOrder: 0, active: true });
  }

  editTable(table: GastronomyTable): void {
    this.editing = table;
    this.showForm = true;
    this.form.reset({ name: table.name, sortOrder: table.sortOrder, active: table.active });
  }

  cancelForm(): void {
    this.showForm = false;
    this.editing = null;
  }

  save(): void {
    if (this.form.invalid || this.saving) return;
    this.saving = true;
    const value = this.form.getRawValue();
    const body: GastronomyTableRequest = {
      name: value.name?.trim() || '',
      sortOrder: Number(value.sortOrder),
      active: !!value.active,
    };
    const request = this.editing
      ? this.gastronomyService.updateTable(this.editing.id, body)
      : this.gastronomyService.createTable(body);

    request.pipe(finalize(() => this.saving = false)).subscribe({
      next: () => {
        this.toastr.success(this.editing ? 'Mesa actualizada.' : 'Mesa creada.');
        this.cancelForm();
        this.load();
        this.data.refreshSalon();
      },
      error: error => this.toastr.error(this.message(error)),
    });
  }

  close(): void {
    this.dialogRef.close();
  }

  deleteTable(table: GastronomyTable): void {
    if (this.deletingId !== null || !window.confirm(`¿Eliminar ${table.name}? Esta acción no se puede deshacer.`)) return;
    this.deletingId = table.id;
    this.gastronomyService.deleteTable(table.id).pipe(finalize(() => this.deletingId = null)).subscribe({
      next: () => { this.toastr.success('Mesa eliminada.'); this.load(); this.data.refreshSalon(); },
      error: error => this.toastr.error(this.message(error)),
    });
  }

  private message(error: any): string {
    return error?.error?.message || error?.error?.error || 'No se pudo guardar la mesa.';
  }
}
