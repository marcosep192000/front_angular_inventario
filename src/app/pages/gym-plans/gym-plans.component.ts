import { CommonModule } from '@angular/common';
import { Component, Inject, inject, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { finalize, forkJoin } from 'rxjs';
import { ToastrService } from 'ngx-toastr';
import { GymActivity, GymMembershipPlan, GymMembershipPlanRequest } from '../../interfaces/gym';
import { GymService } from '../../services/gym.service';
import { TokenService } from '../../services/token.service';
import { GymPlanDialogComponent } from './gym-plans-dialog.component';

@Component({
  selector: 'app-gym-plans', standalone: true,
  imports: [CommonModule, RouterLink, FormsModule, MatButtonModule, MatDialogModule, MatIconModule, MatProgressSpinnerModule],
  templateUrl: './gym-plans.component.html', styleUrl: './gym-plans.component.css'
})
export class GymPlansComponent implements OnInit {
  plans: GymMembershipPlan[] = [];
  activities: GymActivity[] = [];
  activityCode = '';
  activityName = '';
  loading = true;
  saving = false;
  activeChangeId: number | null = null;
  error = '';
  private readonly token = inject(TokenService, { optional: true });
  readonly isAdmin = this.token?.getAuthorities().some(role => role === 'ADMIN' || role === 'ROLE_ADMIN') ?? false;

  constructor(private readonly gym: GymService, private readonly dialog: MatDialog, private readonly toastr: ToastrService) {}

  ngOnInit(): void { this.load(); }
  activityNames(plan: GymMembershipPlan): string { return (plan.activities ?? []).map(a => a.name).join(', ') || 'ninguna'; }

  load(): void {
    this.loading = true;
    this.error = '';
    forkJoin({ plans: this.gym.membershipPlans(), activities: this.gym.activities() }).pipe(finalize(() => this.loading = false)).subscribe({
      next: result => { this.plans = result.plans; this.activities = result.activities; },
      error: () => this.error = 'No se pudieron cargar planes o actividades.'
    });
  }

  create(): void { this.openDialog(); }
  edit(plan: GymMembershipPlan): void { this.openDialog(plan); }

  private openDialog(plan?: GymMembershipPlan): void {
    if (this.saving || !this.isAdmin) return;
    this.dialog.open(GymPlanDialogComponent, { width: '460px', data: { plan, activities: this.activities.filter(a => a.active) } }).afterClosed().subscribe((request?: GymMembershipPlanRequest) => {
      if (!request || this.saving) return;
      this.saving = true;
      (plan ? this.gym.updateMembershipPlan(plan.id, request) : this.gym.createMembershipPlan(request)).pipe(finalize(() => this.saving = false)).subscribe({
        next: () => { this.toastr.success(plan ? 'Plan actualizado.' : 'Plan creado.'); this.load(); },
        error: error => this.toastr.error(error?.error?.message ?? 'No se pudo guardar el plan.')
      });
    });
  }

  createActivity(): void {
    const code = this.activityCode.trim();
    const name = this.activityName.trim();
    if (!this.isAdmin || !this.validActivity(code, name) || this.saving) return;
    this.saving = true;
    this.gym.createActivity({ code, name, active: true }).pipe(finalize(() => this.saving = false)).subscribe({
      next: () => { this.activityCode = ''; this.activityName = ''; this.toastr.success('Actividad creada.'); this.load(); },
      error: error => this.toastr.error(error?.error?.message ?? 'No se pudo crear la actividad.')
    });
  }

  editActivity(activity: GymActivity): void {
    if (!this.isAdmin || this.saving) return;
    this.dialog.open(GymActivityDialogComponent, { width: '440px', maxWidth: 'calc(100vw - 32px)', data: activity }).afterClosed().subscribe((updated?: GymActivity) => {
      if (!updated) return;
      this.toastr.success('Actividad actualizada.');
      this.load();
    });
  }

  toggleActivity(activity: GymActivity): void {
    if (!this.isAdmin || this.saving) return;
    if (activity.active && !window.confirm('La actividad no se eliminará ni afectará su historial, pero dejará de estar disponible para nuevas asignaciones y horarios. ¿Desactivarla?')) return;
    this.saving = true;
    this.gym.updateActivity(activity.id, { code: activity.code, name: activity.name, active: !activity.active }).pipe(finalize(() => this.saving = false)).subscribe({
      next: () => { this.toastr.success(activity.active ? 'Actividad desactivada.' : 'Actividad reactivada.'); this.load(); },
      error: error => this.toastr.error(error?.error?.message ?? 'No se pudo actualizar el estado de la actividad.')
    });
  }

  toggleActive(plan: GymMembershipPlan): void {
    if (!this.isAdmin || this.activeChangeId != null || this.saving) return;
    this.activeChangeId = plan.id;
    this.gym.setMembershipPlanActive(plan.id, { active: !plan.active }).pipe(finalize(() => this.activeChangeId = null)).subscribe({
      next: () => { this.toastr.success(plan.active ? 'Plan desactivado.' : 'Plan activado.'); this.load(); },
      error: () => this.toastr.error('No se pudo actualizar el estado del plan.')
    });
  }

  private validActivity(code: string, name: string): boolean { return /^[A-Za-z0-9_]{2,40}$/.test(code) && !!name && name.length <= 120; }
}

@Component({
  selector: 'app-gym-activity-dialog', standalone: true,
  imports: [CommonModule, FormsModule, MatButtonModule, MatDialogModule, MatFormFieldModule, MatInputModule],
  template: `
    <header class="gym-activity-dialog__header"><h2 mat-dialog-title>Editar actividad</h2><button mat-icon-button type="button" aria-label="Cerrar" (click)="cancel()" [disabled]="saving">×</button></header>
    <div mat-dialog-content class="gym-activity-form">
      <p>Actualizá el código o nombre sin modificar su estado actual.</p>
      <mat-form-field><mat-label>Código</mat-label><input matInput [(ngModel)]="code" maxlength="40" required></mat-form-field>
      <mat-form-field><mat-label>Nombre</mat-label><input matInput [(ngModel)]="name" maxlength="120" required></mat-form-field>
      <p class="dialog-error" *ngIf="error" role="alert">{{error}}</p>
    </div>
    <div mat-dialog-actions align="end">
      <button mat-button [disabled]="saving" (click)="cancel()">Cancelar</button>
      <button mat-raised-button color="primary" [disabled]="saving || !valid || !changed" (click)="save()">Guardar cambios</button>
    </div>
  `,
  styles: ['.gym-activity-dialog__header{display:flex;align-items:flex-start;justify-content:space-between;margin:0 -24px;padding:18px 22px;color:#fff;background:linear-gradient(135deg,#39216d,#7955bb)}.gym-activity-dialog__header h2{margin:0;color:#fff}.gym-activity-dialog__header button{color:#fff}.gym-activity-form{display:grid;gap:8px;min-width:280px}.gym-activity-form p{margin:0 0 8px;color:#62566b}.gym-activity-form mat-form-field{width:100%}.dialog-error{padding:10px;border-radius:8px;background:#fef2f2;color:#a41e1e}']
})
export class GymActivityDialogComponent {
  code: string;
  name: string;
  saving = false;
  error = '';

  constructor(@Inject(MAT_DIALOG_DATA) readonly activity: GymActivity, private readonly dialogRef: MatDialogRef<GymActivityDialogComponent>, private readonly gym: GymService) {
    this.code = activity.code;
    this.name = activity.name;
  }

  get valid(): boolean { return /^[A-Za-z0-9_]{2,40}$/.test(this.code.trim()) && !!this.name.trim() && this.name.trim().length <= 120; }
  get changed(): boolean { return this.code.trim().toUpperCase() !== this.activity.code || this.name.trim() !== this.activity.name; }
  cancel(): void { if (!this.saving) this.dialogRef.close(); }

  save(): void {
    if (this.saving || !this.valid || !this.changed) return;
    this.saving = true;
    this.error = '';
    this.gym.updateActivity(this.activity.id, { code: this.code.trim(), name: this.name.trim(), active: this.activity.active }).pipe(finalize(() => this.saving = false)).subscribe({
      next: updated => this.dialogRef.close(updated),
      error: error => this.error = error?.error?.message ?? 'No se pudo actualizar la actividad.'
    });
  }
}
