import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { ToastrService } from 'ngx-toastr';
import { finalize } from 'rxjs';
import { GymActivity, GymAttendance, GymRejectedAccess, GymFinancialStatus, GymMemberProfile, GymMemberStatus, GymMembership, GymMembershipReception } from '../../interfaces/gym';
import { GymService } from '../../services/gym.service';
import { TokenService } from '../../services/token.service';

type RecentAuthorization = { occurredAt: string; result: 'Autorizado' | 'Rechazado'; detail: string; warning: string | null };

@Component({
  selector: 'app-gym-reception', standalone: true,
  imports: [CommonModule, FormsModule, MatButtonModule, MatFormFieldModule, MatIconModule, MatInputModule, MatProgressSpinnerModule, MatSelectModule, RouterLink],
  templateUrl: './gym-reception.component.html', styleUrl: './gym-reception.component.css',
})
export class GymReceptionComponent implements OnInit {
  clients: GymMemberProfile[] = [];
  filteredClients: GymMemberProfile[] = [];
  search = '';
  selectedClient: GymMemberProfile | null = null;
  memberStatus: GymMemberStatus | null = null;
  memberships: GymMembership[] = [];
  financials: Record<number, GymFinancialStatus> = {};
  expiringMemberships: GymMembershipReception[] = [];
  expiredMemberships: GymMembershipReception[] = [];
  memberAttendances: GymAttendance[] = [];
  memberRejectedAccess: GymRejectedAccess[] = [];
  today: GymAttendance[] = [];
  activityTab: 'attendances' | 'authorizations' = 'attendances';
  selectedMembershipId: number | null = null;
  selectedActivityId: number | null = null;
  loadingClients = true;
  loadingMember = false;
  registering = false;
  error = '';
  private readonly attendanceKeys = new Map<string, string>();
  private memberRequestVersion = 0;

  constructor(private readonly gym: GymService, private readonly toastr: ToastrService, private readonly router: Router, private readonly tokens: TokenService) {}
  get isAdmin(): boolean { return this.tokens.getAuthorities().some(role => role === 'ADMIN' || role === 'ROLE_ADMIN'); }

  ngOnInit(): void {
    this.gym.memberProfiles().subscribe({
      next: clients => { this.clients = clients; this.filterClients(); this.loadingClients = false; },
      error: () => { this.loadingClients = false; this.error = 'No se pudo cargar la lista de socios.'; },
    });
    this.loadToday();
    this.loadRenewals();
  }

  filterClients(): void {
    if (!this.search.trim()) {
      this.clearSelection(false);
      return;
    }
    const terms = this.normalized(this.search).split(/\s+/).filter(Boolean);
    this.filteredClients = this.clients.filter(client => {
      const value = this.normalized([client.name, client.lastName, client.cuit, client.tel, client.email].filter(Boolean).join(' '));
      return terms.every(term => value.includes(term));
    }).slice(0, 30);
  }

  clearSelection(clearSearch = true): void {
    this.memberRequestVersion++;
    if (clearSearch) this.search = '';
    this.filteredClients = [];
    this.selectedClient = null;
    this.memberStatus = null;
    this.memberships = [];
    this.financials = {};
    this.memberAttendances = [];
    this.memberRejectedAccess = [];
    this.selectedMembershipId = null;
    this.selectedActivityId = null;
    this.loadingMember = false;
    this.error = '';
  }

  selectClient(client: GymMemberProfile): void {
    this.memberRequestVersion++;
    this.selectedClient = client;
    this.search = this.clientName(client);
    this.filteredClients = [];
    this.memberStatus = null;
    this.memberships = [];
    this.financials = {};
    this.memberAttendances = [];
    this.memberRejectedAccess = [];
    this.selectedMembershipId = null;
    this.selectedActivityId = null;
    this.error = '';
    this.loadMember();
  }

  eligibleMemberships(): GymMembership[] {
    const today = this.datePart(new Date());
    return this.memberships.filter(membership => membership.status === 'ACTIVE'
      && membership.startDate <= today && membership.expiresAt >= today);
  }

  get requiresMembershipSelection(): boolean { return this.eligibleMemberships().length > 1; }
  get selectedMembership(): GymMembership | null {
    if (this.selectedMembershipId != null) return this.eligibleMemberships().find(membership => membership.membershipId === this.selectedMembershipId) ?? null;
    return this.requiresMembershipSelection ? null : this.eligibleMemberships()[0] ?? null;
  }
  selectedMembershipActivities(): GymActivity[] { return this.selectedMembership?.activities ?? []; }
  get requiresActivitySelection(): boolean {
    const membership = this.selectedMembership;
    return !!membership && !membership.allActivities && this.selectedMembershipActivities().length > 1;
  }
  get canRegister(): boolean {
    return !!this.selectedClient && !!this.memberStatus && this.memberStatus.status === 'ACTIVE'
      && !!this.selectedMembership && this.financial(this.selectedMembership)?.accessEligible === true
      && !this.registering && (!this.requiresMembershipSelection || this.selectedMembershipId != null)
      && (!this.requiresActivitySelection || this.selectedActivityId != null);
  }

  onMembershipChanged(): void { this.selectDefaultActivity(); }

  registerAttendance(): void {
    if (!this.canRegister || !this.selectedClient) return;
    this.registering = true;
    this.error = '';
    const membership = this.selectedMembership;
    if (!membership) return;
    const activityId = membership.allActivities ? undefined : this.selectedActivityId ?? undefined;
    this.sendAttendance(membership.membershipId, activityId, false);
  }
  private sendAttendance(membershipId: number, activityId: number | undefined, confirmRepeatedAttendance: boolean): void {
    if (!this.selectedClient) return;
    const key = this.attendanceKey(membershipId, activityId, confirmRepeatedAttendance);
    this.gym.registerAttendance(this.selectedClient.id, membershipId, activityId, confirmRepeatedAttendance, key).pipe(finalize(() => this.registering = false)).subscribe({
      next: () => { this.attendanceKeys.delete(this.attendanceFingerprint(membershipId, activityId, confirmRepeatedAttendance)); this.toastr.success('Asistencia registrada.'); this.loadMember(); this.loadToday(); },
      error: error => {
        if (error?.status === 409 && error?.error?.error === 'GYM_RECENT_ATTENDANCE_CONFIRMATION_REQUIRED' && !confirmRepeatedAttendance) {
          this.registering = false;
          if (window.confirm('El socio ya registró un ingreso en los últimos 5 minutos. ¿Confirmás el reingreso?')) { this.registering = true; this.sendAttendance(membershipId, activityId, true); }
          return;
        }
        this.error = error?.error?.message ?? 'No se pudo registrar la asistencia.'; this.toastr.error(this.error); this.loadMember();
      },
    });
  }
  openMember(): void { if (this.selectedClient) void this.router.navigate(['/dashboard/gym/members', this.selectedClient.id]); }

  clientName(client: GymMemberProfile): string { return `${client.name ?? ''} ${client.lastName ?? ''}`.trim() || 'Socio sin nombre'; }
  statusLabel(): string {
    const labels: Record<string, string> = { ACTIVE: 'Activa', SCHEDULED: 'Programada', EXPIRED: 'Vencida', PENDING: 'Pendiente de cobro', NO_MEMBERSHIP: 'Sin membresía' };
    return this.memberStatus ? labels[this.memberStatus.status] : '';
  }
  membershipLabel(membership: GymMembership): string { return `${membership.planName} · ${membership.startDate} a ${membership.expiresAt}`; }

  financial(membership: GymMembership): GymFinancialStatus | undefined { return this.financials[membership.membershipId] ?? membership.financialStatus; }

  get recentFinancialMemberships(): GymMembership[] {
    return [...this.memberships]
      .sort((left, right) => this.financialDate(right).localeCompare(this.financialDate(left)) || right.membershipId - left.membershipId)
      .slice(0, 3);
  }
  get recentTodayAttendances(): GymAttendance[] { return this.mostRecent(this.today, attendance => attendance.attendedAt, 3); }
  get recentAuthorizations(): RecentAuthorization[] {
    const authorized = this.memberAttendances.map(attendance => ({
      occurredAt: attendance.attendedAt,
      result: 'Autorizado' as const,
      detail: attendance.planName || 'Ingreso autorizado',
      warning: attendance.repeatedEntryConfirmed ? `Reingreso confirmado por ${attendance.repeatedEntryConfirmedByName || 'recepción'}` : null,
    }));
    const rejected = this.memberRejectedAccess.map(access => ({
      occurredAt: access.rejectedAt,
      result: 'Rechazado' as const,
      detail: access.reason || 'Sin motivo informado',
      warning: access.operatorName ? `Operador: ${access.operatorName}` : null,
    }));
    return this.mostRecent([...authorized, ...rejected], authorization => authorization.occurredAt, 3);
  }

  private loadMember(): void {
    if (!this.selectedClient) return;
    this.loadingMember = true;
    const clientId = this.selectedClient.id;
    const version = this.memberRequestVersion;
    this.gym.attendanceHistory(clientId).subscribe({
      next: attendances => { if (this.isCurrentSelection(clientId, version)) this.memberAttendances = attendances; },
      error: () => { if (this.isCurrentSelection(clientId, version)) this.memberAttendances = []; },
    });
    this.gym.rejectedAccessHistory(clientId).subscribe({
      next: values => { if (this.isCurrentSelection(clientId, version)) this.memberRejectedAccess = values; },
      error: () => { if (this.isCurrentSelection(clientId, version)) this.memberRejectedAccess = []; },
    });
    this.gym.memberStatus(clientId).pipe(finalize(() => {
      if (this.isCurrentSelection(clientId, version)) this.loadingMember = false;
    })).subscribe({
      next: status => {
        if (!this.isCurrentSelection(clientId, version)) return;
        this.memberStatus = status;
        this.loadMemberships(clientId, version);
      },
      error: error => {
        if (this.isCurrentSelection(clientId, version)) this.error = error?.error?.message ?? 'No se pudo consultar el estado del socio.';
      },
    });
  }
  private loadMemberships(clientId: number, version: number): void {
    this.gym.memberships(clientId).subscribe({
      next: memberships => {
        if (!this.isCurrentSelection(clientId, version)) return;
        this.memberships = memberships;
        memberships.forEach(membership => this.gym.financialStatus(membership.membershipId).subscribe({
          next: financial => { if (this.isCurrentSelection(clientId, version)) this.financials[membership.membershipId] = financial; },
        }));
        this.selectedMembershipId = this.requiresMembershipSelection ? null : this.eligibleMemberships()[0]?.membershipId ?? null;
        this.selectDefaultActivity();
      },
      error: error => {
        if (this.isCurrentSelection(clientId, version)) this.error = error?.error?.message ?? 'No se pudieron cargar las membresías.';
      },
    });
  }
  private isCurrentSelection(clientId: number, version: number): boolean {
    return this.memberRequestVersion === version && this.selectedClient?.id === clientId;
  }
  private loadRenewals(): void {
    const date = new Date(); date.setDate(date.getDate() + 7);
    this.gym.expiringMemberships(this.datePart(date)).subscribe({ next: values => this.expiringMemberships = values, error: () => this.expiringMemberships = [] });
    this.gym.expiredMemberships().subscribe({ next: values => this.expiredMemberships = values, error: () => this.expiredMemberships = [] });
  }
  private loadToday(): void { this.gym.todayAttendances().subscribe({ next: values => this.today = values, error: () => this.today = [] }); }
  private financialDate(membership: GymMembership): string { return this.financial(membership)?.dueDate ?? membership.startDate; }
  private mostRecent<T>(values: readonly T[], dateOf: (value: T) => string, limit: number): T[] {
    return [...values].sort((left, right) => dateOf(right).localeCompare(dateOf(left))).slice(0, limit);
  }
  private selectDefaultActivity(): void {
    const membership = this.selectedMembership;
    this.selectedActivityId = membership && !membership.allActivities && membership.activities.length === 1 ? membership.activities[0].id : null;
  }
  private attendanceKey(membershipId: number, activityId: number | undefined, confirmed: boolean): string {
    const fingerprint = this.attendanceFingerprint(membershipId, activityId, confirmed);
    let key = this.attendanceKeys.get(fingerprint);
    if (!key) {
      key = typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID() : `gym-attendance-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      this.attendanceKeys.set(fingerprint, key);
    }
    return key;
  }
  private attendanceFingerprint(membershipId: number, activityId: number | undefined, confirmed: boolean): string {
    return `${this.selectedClient?.id}:${membershipId}:${activityId ?? ''}:${confirmed}`;
  }
  private normalized(value: string): string { return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim(); }
  private datePart(value: Date): string { return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`; }
}




