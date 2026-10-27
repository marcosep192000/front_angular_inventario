import { Injectable } from '@angular/core';
import { JwtHelperService } from '@auth0/angular-jwt';

const KEY = 'pixels-waiter-access-token';
@Injectable({ providedIn: 'root' })
export class WaiterSessionService {
  private readonly jwt = new JwtHelperService();
  token(): string { return sessionStorage.getItem(KEY) || ''; }
  active(): boolean { const token=this.token(); return !!token && !this.jwt.isTokenExpired(token) && this.jwt.decodeToken(token)?.sessionScope === 'MOBILE_WAITER'; }
  start(token: string): void { sessionStorage.setItem(KEY, token); }
  clear(): void { sessionStorage.removeItem(KEY); }
}
