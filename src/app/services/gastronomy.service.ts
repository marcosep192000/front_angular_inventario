import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environments } from '../../environments/environments';
import { DeliveryCashCollectionRequest, DeliveryCashDispatchRequest, DeliveryCashRemittanceRequest, DeliveryCashSettlementView, GastronomyCancellationRequest, GastronomyGroup, GastronomyGroupPayload, GastronomyKitchenItem, GastronomyKitchenPreparationRequest, GastronomyOption, GastronomyOptionPayload, GastronomyOrderCheckoutRequest, GastronomyOrderCheckoutResponse, GastronomyOrderItemRequest, GastronomyOrderRequest, GastronomyOrderResponse, GastronomyTable, GastronomyTableRequest } from '../interfaces/gastronomy';

@Injectable({ providedIn: 'root' })
export class GastronomyService {
  private readonly base = environments.baseURL;
  constructor(private http: HttpClient) {}

  groups(productId: number): Observable<GastronomyGroup[]> { return this.http.get<GastronomyGroup[]>(`${this.base}products/${productId}/gastronomy/groups`); }
  createGroup(productId: number, body: GastronomyGroupPayload): Observable<GastronomyGroup> { return this.http.post<GastronomyGroup>(`${this.base}products/${productId}/gastronomy/groups`, body); }
  updateGroup(productId: number, groupId: number, body: GastronomyGroupPayload): Observable<GastronomyGroup> { return this.http.put<GastronomyGroup>(`${this.base}products/${productId}/gastronomy/groups/${groupId}`, body); }
  deleteGroup(productId: number, groupId: number): Observable<void> { return this.http.delete<void>(`${this.base}products/${productId}/gastronomy/groups/${groupId}`); }
  createOption(productId: number, groupId: number, body: GastronomyOptionPayload): Observable<GastronomyOption> { return this.http.post<GastronomyOption>(`${this.base}products/${productId}/gastronomy/groups/${groupId}/options`, body); }
  updateOption(productId: number, groupId: number, optionId: number, body: GastronomyOptionPayload): Observable<GastronomyOption> { return this.http.put<GastronomyOption>(`${this.base}products/${productId}/gastronomy/groups/${groupId}/options/${optionId}`, body); }
  deleteOption(productId: number, groupId: number, optionId: number): Observable<void> { return this.http.delete<void>(`${this.base}products/${productId}/gastronomy/groups/${groupId}/options/${optionId}`); }
  listTables(): Observable<GastronomyTable[]> { return this.http.get<GastronomyTable[]>(`${this.base}gastronomy/tables`); }
  createTable(body: GastronomyTableRequest): Observable<GastronomyTable> { return this.http.post<GastronomyTable>(`${this.base}gastronomy/tables`, body); }
  updateTable(id: number, body: GastronomyTableRequest): Observable<GastronomyTable> { return this.http.put<GastronomyTable>(`${this.base}gastronomy/tables/${id}`, body); }
  createOrder(body: GastronomyOrderRequest): Observable<GastronomyOrderResponse> { return this.http.post<GastronomyOrderResponse>(`${this.base}gastronomy/orders`, body); }
  getOrder(id: number): Observable<GastronomyOrderResponse> { return this.http.get<GastronomyOrderResponse>(`${this.base}gastronomy/orders/${id}`); }
  activeCounterOrders(): Observable<GastronomyOrderResponse[]> { return this.http.get<GastronomyOrderResponse[]>(`${this.base}gastronomy/orders/active-counter`); }
  checkoutOrder(id: number, body: GastronomyOrderCheckoutRequest): Observable<GastronomyOrderCheckoutResponse> { return this.http.post<GastronomyOrderCheckoutResponse>(`${this.base}gastronomy/orders/${id}/checkout`, body); }
  addOrderItem(orderId: number, body: GastronomyOrderItemRequest): Observable<GastronomyOrderResponse> { return this.http.post<GastronomyOrderResponse>(`${this.base}gastronomy/orders/${orderId}/items`, body); }
  updateOrderItem(orderId: number, itemId: number, body: GastronomyOrderItemRequest): Observable<GastronomyOrderResponse> { return this.http.put<GastronomyOrderResponse>(`${this.base}gastronomy/orders/${orderId}/items/${itemId}`, body); }
  cancelOrderItem(orderId: number, itemId: number, body: GastronomyCancellationRequest): Observable<GastronomyOrderResponse> { return this.http.post<GastronomyOrderResponse>(`${this.base}gastronomy/orders/${orderId}/items/${itemId}/cancel`, body); }
  sendToKitchen(orderId: number): Observable<GastronomyOrderResponse> { return this.http.post<GastronomyOrderResponse>(`${this.base}gastronomy/orders/${orderId}/send-to-kitchen`, {}); }
  kitchenItems(): Observable<GastronomyKitchenItem[]> { return this.http.get<GastronomyKitchenItem[]>(`${this.base}gastronomy/kitchen/items`); }
  changeKitchenPreparation(itemId: number, body: GastronomyKitchenPreparationRequest): Observable<GastronomyKitchenItem> { return this.http.put<GastronomyKitchenItem>(`${this.base}gastronomy/kitchen/items/${itemId}/preparation`, body); }
  deliverKitchenItem(itemId: number): Observable<GastronomyKitchenItem> { return this.http.post<GastronomyKitchenItem>(`${this.base}gastronomy/kitchen/items/${itemId}/deliver`, {}); }
  deliverKitchenOrder(orderId: number): Observable<GastronomyKitchenItem[]> { return this.http.post<GastronomyKitchenItem[]>(`${this.base}gastronomy/kitchen/orders/${orderId}/deliver`, {}); }
  completeHistoricalInvoicedFulfillment(orderId: number): Observable<unknown> { return this.http.post<unknown>(`${this.base}gastronomy/orders/${orderId}/complete-historical-invoiced-fulfillment`, {}); }
  getDeliveryCashSettlementByCloudOrder(cloudOrderId: number): Observable<DeliveryCashSettlementView> { return this.http.get<DeliveryCashSettlementView>(`${this.base}gastronomy/delivery-cash-settlements/cloud-orders/${cloudOrderId}`); }
  // POST endpoints still return a JPA entity, not the stable DeliveryCashSettlementView contract.
  dispatchDeliveryCash(cloudOrderId: number, body: DeliveryCashDispatchRequest): Observable<unknown> { return this.http.post<unknown>(`${this.base}gastronomy/delivery-cash-settlements/cloud-orders/${cloudOrderId}/dispatch`, body); }
  collectDeliveryCash(settlementId: number, body: DeliveryCashCollectionRequest): Observable<unknown> { return this.http.post<unknown>(`${this.base}gastronomy/delivery-cash-settlements/${settlementId}/collect`, body); }
  remitDeliveryCash(settlementId: number, body: DeliveryCashRemittanceRequest): Observable<unknown> { return this.http.post<unknown>(`${this.base}gastronomy/delivery-cash-settlements/${settlementId}/remit`, body); }
}
