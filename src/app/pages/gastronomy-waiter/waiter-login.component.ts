import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { WaiterApiService } from '../../services/waiter-api.service';
import { WaiterSessionService } from '../../services/waiter-session.service';

@Component({
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <main class="waiter-login">
      <section class="waiter-login__card" aria-labelledby="waiter-login-title">
        <img class="waiter-login__logo" src="assets/logo.png" alt="Pixels">
        <p class="waiter-login__eyebrow">GASTRONOMÍA</p>
        <h1 id="waiter-login-title">Pixels Mozo</h1>
        <p class="waiter-login__intro">Ingresá tu identificación y PIN para atender tus mesas.</p>
        <label for="waiter-id">ID de usuario</label>
        <input id="waiter-id" type="number" [(ngModel)]="userId" placeholder="Ej.: 2" inputmode="numeric" autocomplete="username">
        <label for="waiter-pin">PIN</label>
        <input id="waiter-pin" type="password" [(ngModel)]="pin" placeholder="4 a 6 dígitos" inputmode="numeric" minlength="4" maxlength="6" autocomplete="current-password" (keyup.enter)="login()">
        <p class="waiter-login__error" *ngIf="error" role="alert">No se pudo iniciar sesión. Verificá tu ID y PIN.</p>
        <button class="waiter-login__submit" [disabled]="loading || !userId || pin.length < 4" (click)="login()">{{ loading ? 'INGRESANDO…' : 'INGRESAR' }}</button>
        <p class="waiter-login__secure">Acceso exclusivo para mozos autorizados.</p>
      </section>
    </main>`,
  styles: [`
    :host { display: block; min-height: 100dvh; }
    * { box-sizing: border-box; }
    .waiter-login { min-height: 100dvh; display: grid; place-items: center; padding: 24px 16px; background: radial-gradient(circle at top, #8b5cf6 0, #5b21b6 38%, #28104d 100%); font-family: Arial, sans-serif; }
    .waiter-login__card { width: min(100%, 400px); padding: 28px 22px 24px; border-radius: 24px; color: #2e1065; background: rgba(255,255,255,.98); box-shadow: 0 20px 48px rgba(31, 10, 66, .34); }
    .waiter-login__logo { display: block; width: 72px; height: 72px; margin: 0 auto 16px; object-fit: contain; border-radius: 18px; }
    .waiter-login__eyebrow { margin: 0 0 4px; color: #7e22ce; font-size: .72rem; font-weight: 800; letter-spacing: .13em; text-align: center; }
    h1 { margin: 0; color: #4c1d95; font-size: clamp(1.8rem, 7vw, 2.2rem); text-align: center; }
    .waiter-login__intro { margin: 12px 0 24px; color: #5b456f; line-height: 1.45; text-align: center; }
    label { display: block; margin: 15px 0 6px; color: #4c1d95; font-size: .9rem; font-weight: 700; }
    input, button { width: 100%; min-height: 48px; border-radius: 12px; font: inherit; }
    input { padding: 12px 14px; color: #2e1065; border: 1px solid #c4b5fd; background: #fafaff; outline: none; }
    input:focus { border-color: #7c3aed; box-shadow: 0 0 0 3px rgba(124,58,237,.18); }
    .waiter-login__submit { margin-top: 24px; border: 0; color: #fff; background: linear-gradient(135deg, #7c3aed, #5b21b6); font-weight: 800; letter-spacing: .04em; box-shadow: 0 8px 18px rgba(91,33,182,.25); cursor: pointer; }
    .waiter-login__submit:disabled { opacity: .55; box-shadow: none; cursor: not-allowed; }
    .waiter-login__error { margin: 14px 0 0; padding: 10px 12px; border-radius: 10px; color: #991b1b; background: #fef2f2; font-size: .9rem; }
    .waiter-login__secure { margin: 20px 0 0; color: #76658b; font-size: .78rem; text-align: center; }
    @media (max-width: 380px) { .waiter-login { padding: 16px 12px; } .waiter-login__card { padding: 24px 18px 20px; border-radius: 20px; } }
  `],
})
export class WaiterLoginComponent {
  userId?: number;
  pin = '';
  loading = false;
  error = false;

  constructor(private api: WaiterApiService, private session: WaiterSessionService, private router: Router) {}

  login() {
    if (!this.userId || !/^\d{4,6}$/.test(this.pin)) return;
    this.loading = true;
    this.error = false;
    this.api.login(this.userId, this.pin).subscribe({
      next: r => {
        this.session.start(r.accessToken);
        this.pin = '';
        this.router.navigateByUrl('/mozo');
      },
      error: () => {
        this.pin = '';
        this.error = true;
        this.loading = false;
      },
    });
  }
}
