import { Injectable } from '@angular/core'; import { HttpClient } from '@angular/common/http'; import { Observable } from 'rxjs'; import { environments } from '../../environments/environments'; import { ServiceCatalog, ServiceCatalogRequest } from '../interfaces/service-catalog';
@Injectable({providedIn:'root'}) export class ServiceCatalogService {
 private readonly url=`${environments.baseURL}services`; constructor(private http:HttpClient){}
 list(q=''):Observable<ServiceCatalog[]>{return this.http.get<ServiceCatalog[]>(this.url,{params:{q}})}
 create(body:ServiceCatalogRequest){return this.http.post<ServiceCatalog>(this.url,body)} update(id:number,body:ServiceCatalogRequest){return this.http.put<ServiceCatalog>(`${this.url}/${id}`,body)}
 deactivate(id:number){return this.http.patch<void>(`${this.url}/${id}/deactivate`,{})} reactivate(id:number){return this.http.patch<void>(`${this.url}/${id}/reactivate`,{})} delete(id:number){return this.http.delete<void>(`${this.url}/${id}`)}
}
