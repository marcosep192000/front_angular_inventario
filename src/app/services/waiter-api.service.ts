import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { GastronomyBillRequest, GastronomyGroup, GastronomyOrderItemRequest, GastronomyOrderResponse, GastronomyTable, GastronomyWaiterReadyItem } from '../interfaces/gastronomy';

export interface WaiterLoginResponse { accessToken: string; tokenType: string; expiresIn: number; userId: number; displayName: string; }
@Injectable({ providedIn: 'root' })
export class WaiterApiService {
  private readonly base = '/api/v1/gastronomy/waiter';
  constructor(private http: HttpClient) {}
  login(userId: number, pin: string): Observable<WaiterLoginResponse> { return this.http.post<WaiterLoginResponse>(`${this.base}/auth/login`, { userId, pin }); }
  logout(): Observable<void> { return this.http.post<void>(`${this.base}/auth/logout`, {}); }
  tables(): Observable<GastronomyTable[]> { return this.http.get<GastronomyTable[]>(`${this.base}/tables`); }
  openTable(tableId: number): Observable<GastronomyOrderResponse> { return this.http.post<GastronomyOrderResponse>(`${this.base}/tables/${tableId}/orders`, {}); }
  order(id: number): Observable<GastronomyOrderResponse> { return this.http.get<GastronomyOrderResponse>(`${this.base}/orders/${id}`); }
  addItem(orderId: number, body: GastronomyOrderItemRequest): Observable<GastronomyOrderResponse> { return this.http.post<GastronomyOrderResponse>(`${this.base}/orders/${orderId}/items`, body); }
  sendToKitchen(orderId: number): Observable<GastronomyOrderResponse> { return this.http.post<GastronomyOrderResponse>(`${this.base}/orders/${orderId}/send-to-kitchen`, {}); }
  deliverItem(orderId: number, itemId: number): Observable<unknown> { return this.http.post(`${this.base}/orders/${orderId}/items/${itemId}/deliver`, {}); }
  requestBill(orderId: number): Observable<GastronomyBillRequest> { return this.http.post<GastronomyBillRequest>(`${this.base}/orders/${orderId}/bill-requests`, {}); }
  billRequest(orderId: number): Observable<GastronomyBillRequest | null> { return this.http.get<GastronomyBillRequest | null>(`${this.base}/orders/${orderId}/bill-request`); }
  cancelBillRequest(requestId: number): Observable<void> { return this.http.post<void>(`${this.base}/bill-requests/${requestId}/cancel`, {}); }
  readyItems(): Observable<GastronomyWaiterReadyItem[]> { return this.http.get<GastronomyWaiterReadyItem[]>(`${this.base}/ready-items`); }
  products(query: string): Observable<any[]> { return this.http.get<any[]>(`${this.base}/products`, { params: { query } }); }
  groups(productId: number): Observable<GastronomyGroup[]> { return this.http.get<GastronomyGroup[]>(`${this.base}/products/${productId}/groups`); }
}
