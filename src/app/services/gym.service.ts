import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environments } from '../../environments/environments';
import { GymBodyMeasurement, GymBodyMeasurementRequest, GymTrainingRequest, GymTrainingSession, GymRoutineCatalogItem, GymRoutine, GymRoutineRequest, GymInactivePage, GymOverrideHistoryPage, GymAccessOverrideRequest, GymActivity, GymActivityRequest, GymAttendance, GymFinancialStatus, GymMemberProfile, GymMemberStatus, GymMembership, GymMembershipContractRequest, GymRejectedAccess, GymAdministrativeIndicators, GymMembershipPayment, GymMembershipPaymentRequest, GymMembershipPrepayment, GymMembershipPrepaymentRequest, GymMembershipPrepaymentPreview, GymCreditBalance, GymCreditConsumptionRequest, GymMembershipPlan, GymMembershipPlanActiveRequest, GymMembershipPlanRequest, GymMembershipReception, GymMembershipRequest, GymFeeInvoiceRequest, GymFeeFiscalDocument } from '../interfaces/gym';

@Injectable({ providedIn: 'root' })
export class GymService {
  private readonly baseUrl = `${environments.baseURL}gym`;
  constructor(private readonly http: HttpClient) {}

  bodyMeasurements(clientId:number): Observable<GymBodyMeasurement[]> { return this.http.get<GymBodyMeasurement[]>(`${this.baseUrl}/members/${clientId}/body-measurements`); }
  saveBodyMeasurement(clientId:number, request:GymBodyMeasurementRequest): Observable<GymBodyMeasurement> { return this.http.post<GymBodyMeasurement>(`${this.baseUrl}/members/${clientId}/body-measurements`,request); }
  routineCatalog(clientId:number): Observable<GymRoutineCatalogItem[]> { return this.http.get<GymRoutineCatalogItem[]>(`${this.baseUrl}/members/${clientId}/routines/catalog`); }
  assignRoutine(clientId:number,routineId:number,startDate:string,status:string): Observable<GymRoutine> { return this.http.post<GymRoutine>(`${this.baseUrl}/members/${clientId}/routines/${routineId}/assign`,{startDate,status}); }
  trainingSessions(clientId:number): Observable<GymTrainingSession[]> { return this.http.get<GymTrainingSession[]>(`${this.baseUrl}/members/${clientId}/training-sessions`); }
  saveTraining(clientId:number, request:GymTrainingRequest, key:string): Observable<GymTrainingSession> { return this.http.post<GymTrainingSession>(`${this.baseUrl}/members/${clientId}/training-sessions`,request,{headers:{'X-Idempotency-Key':key}}); }
  routines(clientId:number): Observable<GymRoutine[]> { return this.http.get<GymRoutine[]>(`${this.baseUrl}/members/${clientId}/routines`); }
  saveRoutine(clientId:number, request:GymRoutineRequest, assignmentId?:number): Observable<GymRoutine> { const url = `${this.baseUrl}/members/${clientId}/routines`; return assignmentId ? this.http.put<GymRoutine>(`${url}/${assignmentId}`,request) : this.http.post<GymRoutine>(url,request); }
  memberStatus(clientId: number): Observable<GymMemberStatus> {
    return this.http.get<GymMemberStatus>(`${this.baseUrl}/members/${clientId}/status`);
  }

  memberProfiles(): Observable<GymMemberProfile[]> {
    return this.http.get<GymMemberProfile[]>(`${this.baseUrl}/members`);
  }

  memberProfile(clientId: number): Observable<GymMemberProfile> {
    return this.http.get<GymMemberProfile>(`${this.baseUrl}/members/${clientId}/profile`);
  }

  memberships(clientId: number): Observable<GymMembership[]> {
    return this.http.get<GymMembership[]>(`${this.baseUrl}/members/${clientId}/memberships`);
  }

  registerAttendance(clientId: number, membershipId?: number, activityId?: number, confirmRepeatedAttendance = false, idempotencyKey?: string, reservationId?: number): Observable<GymAttendance> {
    let params = new HttpParams();
    if (membershipId != null) params = params.set('membershipId', membershipId);
    if (activityId != null) params = params.set('activityId', activityId);
    const headers = idempotencyKey ? new HttpHeaders({ 'X-Idempotency-Key': idempotencyKey }) : undefined;
    return this.http.post<GymAttendance>(`${this.baseUrl}/members/${clientId}/attendances`, { confirmRepeatedAttendance, reservationId }, { params, headers });
  }

  todayAttendances(): Observable<GymAttendance[]> {
    return this.http.get<GymAttendance[]>(`${this.baseUrl}/attendances/today`);
  }
  membershipPlans(): Observable<GymMembershipPlan[]> { return this.http.get<GymMembershipPlan[]>(`${this.baseUrl}/membership-plans`); }
  activities(): Observable<GymActivity[]> { return this.http.get<GymActivity[]>(`${this.baseUrl}/activities`); }
  createActivity(request:GymActivityRequest): Observable<GymActivity> { return this.http.post<GymActivity>(`${this.baseUrl}/activities`,request); }
  updateActivity(id:number, request:GymActivityRequest): Observable<GymActivity> { return this.http.put<GymActivity>(`${this.baseUrl}/activities/${id}`,request); }
  createMembershipPlan(request: GymMembershipPlanRequest): Observable<GymMembershipPlan> { return this.http.post<GymMembershipPlan>(`${this.baseUrl}/membership-plans`, request); }
  updateMembershipPlan(id: number, request: GymMembershipPlanRequest): Observable<GymMembershipPlan> { return this.http.put<GymMembershipPlan>(`${this.baseUrl}/membership-plans/${id}`, request); }
  setMembershipPlanActive(id: number, request: GymMembershipPlanActiveRequest): Observable<GymMembershipPlan> { return this.http.put<GymMembershipPlan>(`${this.baseUrl}/membership-plans/${id}/active`, request); }
  expiringMemberships(date: string): Observable<GymMembershipReception[]> { return this.http.get<GymMembershipReception[]>(`${this.baseUrl}/memberships/expiring`, { params: new HttpParams().set('date', date) }); }
  expiredMemberships(): Observable<GymMembershipReception[]> { return this.http.get<GymMembershipReception[]>(`${this.baseUrl}/memberships/expired`); }
  createMembership(clientId:number, request:GymMembershipRequest): Observable<GymMembership> { return this.http.post<GymMembership>(`${this.baseUrl}/members/${clientId}/memberships`,request); }
  renewMembership(id:number): Observable<GymMembership> { return this.http.post<GymMembership>(`${this.baseUrl}/memberships/${id}/renew`,{}); }
  cancelMembership(id:number, reason:string): Observable<GymMembership> { return this.http.post<GymMembership>(`${this.baseUrl}/memberships/${id}/cancel`,{reason,confirmed:true}); }
  confirmContract(id:number, request:GymMembershipContractRequest): Observable<GymFinancialStatus> { return this.http.post<GymFinancialStatus>(`${this.baseUrl}/memberships/${id}/contract`,request); }
  accessOverrideHistory(clientId:number, page:number): Observable<GymOverrideHistoryPage> { return this.http.get<GymOverrideHistoryPage>(`${this.baseUrl}/members/${clientId}/access-overrides`, { params: { page, size: 10 } }); }
  authorizeAccessOverride(id:number, request:GymAccessOverrideRequest): Observable<number> { return this.http.post<number>(`${this.baseUrl}/memberships/${id}/access-overrides`, request); }
  revokeAccessOverride(id:number): Observable<void> { return this.http.post<void>(`${this.baseUrl}/access-overrides/${id}/revoke`, {}); }
  inactiveMembers(days:number, page:number): Observable<GymInactivePage> { return this.http.get<GymInactivePage>(`${this.baseUrl}/members/inactive`, { params: { days, page } }); }
  administrativeIndicators(): Observable<GymAdministrativeIndicators> { return this.http.get<GymAdministrativeIndicators>(`${this.baseUrl}/administrative-indicators`); }
  financialStatus(id:number): Observable<GymFinancialStatus> { return this.http.get<GymFinancialStatus>(`${this.baseUrl}/memberships/${id}/financial-status`); }
  payMembership(id:number, request:GymMembershipPaymentRequest, idempotencyKey:string): Observable<GymMembershipPayment> { return this.http.post<GymMembershipPayment>(`${this.baseUrl}/memberships/${id}/payments`,request,{headers:{'X-Idempotency-Key':idempotencyKey}}); }
  prepayMembership(id:number, request:GymMembershipPrepaymentRequest, idempotencyKey:string): Observable<GymMembershipPrepayment> { return this.http.post<GymMembershipPrepayment>(`${this.baseUrl}/memberships/${id}/prepayments`,request,{headers:{'X-Idempotency-Key':idempotencyKey}}); }
  prepaymentPreview(id:number, periods:number):Observable<GymMembershipPrepaymentPreview>{return this.http.post<GymMembershipPrepaymentPreview>(`${this.baseUrl}/memberships/${id}/prepayments/preview`,{periods});}
  creditBalance(clientId:number): Observable<GymCreditBalance> { return this.http.get<GymCreditBalance>(`${this.baseUrl}/members/${clientId}/credit-balance`); }
  consumeCredit(clientId:number, feeId:number, request:GymCreditConsumptionRequest, idempotencyKey:string): Observable<GymCreditBalance> { return this.http.post<GymCreditBalance>(`${this.baseUrl}/members/${clientId}/fees/${feeId}/credit-consumption`,request,{headers:{'X-Idempotency-Key':idempotencyKey}}); }
  paymentHistory(clientId:number): Observable<GymMembershipPayment[]> { return this.http.get<GymMembershipPayment[]>(`${this.baseUrl}/members/${clientId}/payments`); }
  attendanceHistory(clientId:number): Observable<GymAttendance[]> { return this.http.get<GymAttendance[]>(`${this.baseUrl}/members/${clientId}/attendances`); }
  rejectedAccessHistory(clientId:number): Observable<GymRejectedAccess[]> { return this.http.get<GymRejectedAccess[]>(`${this.baseUrl}/members/${clientId}/rejected-accesses`); }
  rejectedAccessToday(): Observable<GymRejectedAccess[]> { return this.http.get<GymRejectedAccess[]>(`${this.baseUrl}/rejected-accesses/today`); }
  prepareFeeInvoice(feeId:number, request:GymFeeInvoiceRequest):Observable<GymFeeFiscalDocument>{return this.http.post<GymFeeFiscalDocument>(`${this.baseUrl}/fees/${feeId}/fiscal-document`,request);}
  feeFiscalDocument(feeId:number):Observable<GymFeeFiscalDocument>{return this.http.get<GymFeeFiscalDocument>(`${this.baseUrl}/fees/${feeId}/fiscal-document`);}
}



