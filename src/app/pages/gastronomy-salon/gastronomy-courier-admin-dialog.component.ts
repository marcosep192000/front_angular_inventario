import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { ToastrService } from 'ngx-toastr';

import { Empleado } from '../../interfaces/empleado';
import { GastronomyCourier } from '../../interfaces/gastronomy';
import { EmpleadoService } from '../../services/empleado.service';
import { GastronomyService } from '../../services/gastronomy.service';

@Component({
  selector: 'app-gastronomy-courier-admin-dialog',
  standalone: true,
  imports: [CommonModule, FormsModule, MatButtonModule, MatDialogModule, MatFormFieldModule, MatIconModule, MatInputModule, MatSelectModule],
  templateUrl: './gastronomy-courier-admin-dialog.component.html',
  styleUrl: './gastronomy-courier-admin-dialog.component.css',
})
export class GastronomyCourierAdminDialogComponent implements OnInit {
  couriers: GastronomyCourier[] = [];
  name = '';
  phone = '';
  editing: GastronomyCourier | null = null;
  employees: Empleado[] = [];
  employeeSelection: Record<number, number | null> = {};
  loading = false;
  saving = false;

  constructor(private readonly api: GastronomyService, private readonly employeesApi: EmpleadoService, private readonly toastr: ToastrService, private readonly dialogRef: MatDialogRef<GastronomyCourierAdminDialogComponent>) {}

  ngOnInit(): void { this.load(); this.loadEmployees(); }
  close(): void { this.dialogRef.close(); }

  load(): void {
    this.loading = true;
    this.api.couriers().subscribe({
      next: couriers => { this.couriers = couriers; this.loading = false; },
      error: error => { this.loading = false; this.toastr.error(this.message(error, 'No se pudieron cargar los cadetes.')); },
    });
  }

  beginEdit(courier: GastronomyCourier): void {
    this.editing = courier;
    this.name = courier.name;
    this.phone = courier.phone ?? '';
  }

  cancelEdit(): void { this.editing = null; this.name = ''; this.phone = ''; }

  save(): void {
    const name = this.name.trim();
    if (!name || this.saving) return;
    this.saving = true;
    const body = { name, phone: this.phone.trim() || null };
    const request = this.editing ? this.api.updateCourier(this.editing.id, body) : this.api.createCourier(body);
    request.subscribe({
      next: () => { this.saving = false; this.toastr.success(this.editing ? 'Cadete actualizado.' : 'Cadete agregado.'); this.cancelEdit(); this.load(); },
      error: error => { this.saving = false; this.toastr.error(this.message(error, 'No se pudo guardar el cadete.')); },
    });
  }

  deactivate(courier: GastronomyCourier): void {
    if (this.saving) return;
    this.saving = true;
    this.api.deactivateCourier(courier.id).subscribe({
      next: () => { this.saving = false; this.toastr.success('Cadete desactivado.'); this.load(); },
      error: error => { this.saving = false; this.toastr.error(this.message(error, 'No se pudo desactivar el cadete.')); },
    });
  }

  linkEmployee(courier: GastronomyCourier): void {
    const employeeId = this.employeeSelection[courier.id];
    if (!employeeId || this.saving) return;
    this.saving = true;
    this.api.linkCourierEmployee(courier.id, employeeId).subscribe({
      next: () => { this.saving = false; delete this.employeeSelection[courier.id]; this.toastr.success('Empleado vinculado al cadete.'); this.load(); },
      error: error => { this.saving = false; this.toastr.error(this.message(error, 'No se pudo vincular el empleado.')); },
    });
  }

  unlinkEmployee(courier: GastronomyCourier): void {
    if (this.saving || !courier.employeeId || !window.confirm(`¿Desvincular a ${courier.employeeName ?? 'este empleado'} del cadete?`)) return;
    this.saving = true;
    this.api.unlinkCourierEmployee(courier.id).subscribe({
      next: () => { this.saving = false; this.toastr.success('Empleado desvinculado.'); this.load(); },
      error: error => { this.saving = false; this.toastr.error(this.message(error, 'No se pudo desvincular el empleado.')); },
    });
  }

  employeeLabel(employee: Empleado): string { return `${employee.nombre} ${employee.apellido}`.trim(); }

  private loadEmployees(): void {
    this.employeesApi.getAll().subscribe({
      next: employees => this.employees = employees.filter(employee => employee.activo),
      error: () => this.employees = [],
    });
  }

  private message(error: any, fallback: string): string { return error?.error?.message ?? fallback; }
}
