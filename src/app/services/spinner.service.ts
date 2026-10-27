import { Injectable, signal } from '@angular/core';

@Injectable({
  providedIn: 'root'
})
export class SpinnerService {
  isLoading = signal<boolean>(false);
  private active = 0;
  private timer: ReturnType<typeof setTimeout> | null = null;
  show(): void { this.active++; if (this.active === 1) this.timer = setTimeout(() => { if (this.active) this.isLoading.set(true); }, 300); }
  hide(): void { this.active = Math.max(0, this.active - 1); if (!this.active) { if (this.timer) clearTimeout(this.timer); this.timer = null; this.isLoading.set(false); } }
}
