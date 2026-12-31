import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environments } from '../../environments/environments';

export type OperationAuditAction = 'CREATE' | 'UPDATE' | 'DEACTIVATE' | 'CANCEL' | 'AUTHORIZE' | 'ADJUST' | 'PAY' | 'COLLECT';
export interface OperationAuditEvent { id:number; occurredAt:string; userId:number|null; userLabel:string|null; entityType:string; entityId:string; action:OperationAuditAction; reference:string|null; beforeValues:string|null; afterValues:string|null; metadata:string|null; }
export interface OperationAuditPage { content:OperationAuditEvent[]; totalElements:number; totalPages:number; number:number; size:number; }
export interface OperationAuditFilters { userId?:number|null; entityType?:string; entityId?:string; action?:OperationAuditAction|''; from?:string; to?:string; }

@Injectable({providedIn:'root'})
export class OperationAuditService {
  private readonly url=`${environments.baseURL}audit/events`;
  constructor(private readonly http:HttpClient){}
  search(filters:OperationAuditFilters,page:number,size:number):Observable<OperationAuditPage>{
    let params=new HttpParams().set('page',page).set('size',size).set('sort','occurredAt,desc');
    if(filters.userId!=null)params=params.set('userId',filters.userId);
    if(filters.entityType)params=params.set('entityType',filters.entityType);
    if(filters.entityId)params=params.set('entityId',filters.entityId);
    if(filters.action)params=params.set('action',filters.action);
    if(filters.from)params=params.set('from',new Date(filters.from).toISOString());
    if(filters.to)params=params.set('to',new Date(filters.to).toISOString());
    return this.http.get<OperationAuditPage>(this.url,{params});
  }
}
