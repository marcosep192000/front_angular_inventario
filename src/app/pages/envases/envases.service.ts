import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, map, of, tap } from 'rxjs';
import { TokenService } from '../../services/token.service';
import { environments } from '../../../environments/environments';

export interface Tipo {
  id: number;
  name: string;
  description: string | null;
  replacement_value: number | null;
  return_days: number | null;
  active: boolean;
}
export interface Responsable {
  id: number;
  display_name: string;
  client_id: number | null;
  phone: string | null;
}
export interface Prestamo {
  loan_id: number;
  borrower_id: number;
  display_name: string;
  type_id: number;
  type_name: string;
  loan_date: string;
  due_date: string | null;
  pending: number;
}
export interface Movimiento extends Omit<Prestamo, 'pending' | 'due_date'> {
  id: number;
  recorded_at: string;
  operator_id: number;
  ticket_id: number | null;
  kind: string;
  quantity: number;
  reason: string | null;
}
export interface Asociacion {
  id: number;
  product_id: number;
  presentation_id: number | null;
  type_id: number;
  type_name: string;
  quantity: number;
  active: boolean;
}
export interface Resumen {
  pending: number;
  borrowers: number;
  open_loans: number;
}
export interface GarantiaPendiente { id: number; borrower_id: number | null; reference?: string | null; display_name: string | null; phone?: string | null; type_id: number; type_name: string; pending_quantity: number; unit_amount: number; pending_refund: number; ticket_id: number; created_at?: string; }
export interface ReintegroGarantia { id: number; guarantee_id: number; quantity: number; amount: number; medio_pago: string; ticket_id: number; display_name: string; type_name: string; created_at: string; }
interface Config {
  envasesRetornablesHabilitados: boolean;
}

@Injectable({ providedIn: 'root' })
export class EnvasesService {
  private http = inject(HttpClient);
  private token = inject(TokenService);
  private url = `${environments.baseURL}envases/`;
  readonly activo = signal(false);
  readonly disponible = signal(false);
  readonly error = signal(false);
  private revision = 0;
  get admin() {
    return this.token.getAuthorities().some((r) => r === 'ADMIN' || r === 'ROLE_ADMIN');
  }
  permiso(p: string) {
    return this.admin || this.token.hasPermission(p);
  }
  get operar() {
    return this.permiso('VENTAS_CREAR');
  }

  consultar(retail = true) {
    const revision = ++this.revision;
    this.error.set(false);
    if (!retail || !this.permiso('VENTAS_VER')) {
      this.activo.set(false);
      this.disponible.set(false);
      return of(false);
    }
    return this.http.get<Config>(this.url + 'configuracion').pipe(
      map((c) => {
        if (revision === this.revision) {
          this.disponible.set(true);
          this.activo.set(c.envasesRetornablesHabilitados);
        }
        return c.envasesRetornablesHabilitados;
      }),
      catchError((err) => {
        if (revision === this.revision) {
          this.activo.set(false);
          this.disponible.set(false);
          this.error.set(err.status !== 403);
        }
        return of(false);
      }),
    );
  }

  configurar(value: boolean) {
    ++this.revision;
    return this.http
      .put<Config>(this.url + 'configuracion', { envasesRetornablesHabilitados: value })
      .pipe(tap((c) => this.activo.set(c.envasesRetornablesHabilitados)));
  }

  tipos() {
    return this.http.get<Tipo[]>(this.url + 'tipos');
  }
  prestamos() {
    return this.http.get<Prestamo[]>(this.url + 'prestamos');
  }
  vencidos() {
    return this.http.get<Prestamo[]>(this.url + 'vencidos');
  }
  resumen() {
    return this.http.get<Resumen>(this.url + 'resumen');
  }
  responsables() {
    return this.http.get<Responsable[]>(this.url + 'responsables');
  }
  movimientos() {
    return this.http.get<Movimiento[]>(this.url + 'movimientos');
  }
  asociaciones() {
    return this.http.get<Asociacion[]>(this.url + 'asociaciones');
  }
  garantiasPendientes(q = '') { return this.http.get<GarantiaPendiente[]>(this.url + 'garantias/pendientes', { params: { q } }); }
  reintegrosGarantias() { return this.http.get<ReintegroGarantia[]>(this.url + 'garantias/reintegros'); }
  reintegrarGarantia(body: { guaranteeId: number; quantity: number; medioPago: string; puntoCajaId: number }, key: string) { return this.http.post<{ id: number }>(this.url + 'garantias/reintegros', body, { headers: { 'Idempotency-Key': key } }); }
  editarTipo(id: number, body: object) {
    return this.http.put(this.url + 'tipos/' + id, body);
  }
  registrar(
    path: 'tipos' | 'prestamos' | 'responsables' | 'devoluciones' | 'asociaciones',
    body: object,
    key: string,
  ) {
    return this.http.post<{ id: number }>(this.url + path, body, { headers: { 'Idempotency-Key': key } });
  }
}

export const envasesGuard: CanActivateFn = () => {
  const fallback = inject(Router).parseUrl(inject(TokenService).getDefaultRoute());
  return inject(EnvasesService)
    .consultar()
    .pipe(map((enabled) => enabled || fallback));
};
