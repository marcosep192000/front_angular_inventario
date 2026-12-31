import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environments } from '../../environments/environments';
import { CompositePromotion, CompositePromotionRequest } from '../interfaces/composite-promotion';
@Injectable({ providedIn: 'root' })
export class CompositePromotionService {
  private readonly url = `${environments.baseURL}composite-promotions`;
  constructor(private http: HttpClient) {}
  list(): Observable<CompositePromotion[]> { return this.http.get<CompositePromotion[]>(this.url); }
  create(body: CompositePromotionRequest): Observable<CompositePromotion> { return this.http.post<CompositePromotion>(this.url, body); }
  update(id: number, body: CompositePromotionRequest): Observable<CompositePromotion> { return this.http.put<CompositePromotion>(`${this.url}/${id}`, body); }
  deactivate(id: number): Observable<void> { return this.http.delete<void>(`${this.url}/${id}`); }
  reactivate(id: number): Observable<void> { return this.http.patch<void>(`${this.url}/${id}/reactivate`, {}); }
  delete(id: number): Observable<void> { return this.http.delete<void>(`${this.url}/${id}/permanent`); }
}
