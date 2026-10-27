import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { finalize, forkJoin } from 'rxjs';
import { GymInactivePage, GymAttendance, GymAdministrativeIndicators, GymMembershipReception } from '../../interfaces/gym';
import { GymService } from '../../services/gym.service';
import { TokenService } from '../../services/token.service';

@Component({
  selector: 'app-gym-expirations', standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, MatButtonModule, MatFormFieldModule, MatInputModule, MatProgressSpinnerModule],
  templateUrl: './gym-expirations.component.html', styleUrl: './gym-expirations.component.css',
})
export class GymExpirationsComponent implements OnInit {
  readonly sevenDayDate = (() => { const d = new Date(); d.setDate(d.getDate() + 7); return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-'); })();
  date = this.sevenDayDate;
  sevenDayCount: number | null = null;
  filterLoading = false; filterError = '';
  get isAdmin(): boolean { return this.tokens.getAuthorities().some(role => role === 'ADMIN' || role === 'ROLE_ADMIN'); }
  expiring: GymMembershipReception[] = [];
  expired: GymMembershipReception[] = [];
  todayAttendances: GymAttendance[] = [];
  indicators: GymAdministrativeIndicators | null = null;
  loading = false;
  error = '';
  inactiveDays = 15; inactivePage: GymInactivePage | null = null; inactiveLoading = false; inactiveError = '';
  loadInactive(page = 0): void { if (this.inactiveLoading) return; this.inactiveLoading = true; this.inactiveError = ''; this.gym.inactiveMembers(this.inactiveDays, page).pipe(finalize(() => this.inactiveLoading = false)).subscribe({next: result => this.inactivePage = result, error: () => { this.inactivePage = null; this.inactiveError = 'No se pudo consultar a los socios inactivos.'; }}); }
  constructor(private readonly gym: GymService, private readonly tokens: TokenService) {}
  ngOnInit(): void { if (this.isAdmin) { this.load(); this.loadInactive(); } }
  filterExpiring(): void {
    if (this.filterLoading || !this.date) return;
    this.filterLoading = true; this.filterError = '';
    this.gym.expiringMemberships(this.date).pipe(finalize(() => this.filterLoading = false)).subscribe({next: result => this.expiring = result, error: () => { this.expiring = []; this.filterError = 'No se pudieron consultar los vencimientos para esa fecha.'; }});
  }
  load(): void {
    if (this.loading || !this.date) return;
    this.loading = true; this.error = '';
    forkJoin({ expiring: this.gym.expiringMemberships(this.date), expired: this.gym.expiredMemberships(), today: this.gym.todayAttendances(), indicators: this.gym.administrativeIndicators() }).pipe(finalize(() => this.loading = false)).subscribe({ next: result => { this.expiring = result.expiring; this.sevenDayCount = result.expiring.length; this.expired = result.expired; this.todayAttendances = result.today; this.indicators = result.indicators; }, error: () => this.error = 'No se pudieron consultar los indicadores Gym.' });
  }
}


