import { CommonModule, DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { Subscription, timer } from 'rxjs';
import { UsuarioEmpresa } from '../../../interfaces/administracion';
import { AdministracionService } from '../../../services/administracion.service';
import { OperationAuditAction, OperationAuditEvent, OperationAuditFilters, OperationAuditPage, OperationAuditService } from '../../../services/operation-audit.service';
type AuditValues=Record<string,unknown>;
@Component({selector:'app-activity-history',standalone:true,imports:[CommonModule,FormsModule,DatePipe,MatButtonModule,MatFormFieldModule,MatIconModule,MatInputModule,MatProgressSpinnerModule,MatSelectModule,MatTableModule],templateUrl:'./activity-history.component.html',styleUrl:'./activity-history.component.css'})
export class ActivityHistoryComponent implements OnInit,OnDestroy{
 readonly actions:OperationAuditAction[]=['CREATE','UPDATE','DEACTIVATE','CANCEL','AUTHORIZE','ADJUST','PAY','COLLECT'];readonly entityTypes=['PRODUCT','PROVIDER','CASH_REGISTER','CASH_MOVEMENT','CUSTOMER_COLLECTION','SUPPLIER_PAYMENT','BANK_MOVEMENT','THIRD_PARTY_CHECK','SUPPLIER_CHECK'];readonly columns=['occurredAt','user','entity','action','reference','summary','detail'];readonly pageSize=50;
 filters:OperationAuditFilters={action:''};period='30';advanced=false;users:UsuarioEmpresa[]=[];userError='';refreshNotice='';page:OperationAuditPage={content:[],totalElements:0,totalPages:0,number:0,size:this.pageSize};loading=false;error='';selected:OperationAuditEvent|null=null;private refreshSubscription?:Subscription;private requestInFlight=false;
 constructor(private readonly audit:OperationAuditService,private readonly administration:AdministracionService){}
 ngOnInit():void{this.loadUsers();this.applyPeriod();this.load();this.refreshSubscription=timer(15000,15000).subscribe(()=>this.refresh());document.addEventListener('visibilitychange',this.onVisibilityChange);}
 ngOnDestroy():void{this.refreshSubscription?.unsubscribe();document.removeEventListener('visibilitychange',this.onVisibilityChange);}
 loadUsers():void{this.administration.listarUsuarios().subscribe({next:users=>this.users=users.sort((a,b)=>this.userLabel(a).localeCompare(this.userLabel(b))),error:()=>this.userError='No se pudo cargar la lista de empleados; el historial sigue disponible.'});}
 load(page=0,silent=false):void{if(this.requestInFlight)return;this.requestInFlight=true;if(!silent){this.loading=true;this.error='';this.selected=null;}else this.refreshNotice='';this.audit.search(this.filters,page,this.pageSize).subscribe({next:result=>{this.page=result;this.loading=false;this.requestInFlight=false;},error:error=>{this.loading=false;this.requestInFlight=false;if(silent)this.refreshNotice='No se pudo actualizar el historial. Se conservan los datos mostrados.';else this.error=this.errorMessage(error);}});}
 refresh():void{if(!document.hidden)this.load(this.page.number,true);}
 applyPeriod():void{if(this.period==='custom')return;const end=new Date();const start=new Date(end);if(this.period==='today')start.setHours(0,0,0,0);else start.setDate(start.getDate()-Number(this.period));this.filters.from=this.localDateTime(start);this.filters.to=this.localDateTime(end);}
 periodChanged():void{this.applyPeriod();} clear():void{this.filters={action:''};this.period='30';this.advanced=false;this.applyPeriod();this.load();} previous():void{if(this.page.number>0)this.load(this.page.number-1);} next():void{if(this.page.number+1<this.page.totalPages)this.load(this.page.number+1);} toggleDetail(event:OperationAuditEvent):void{this.selected=this.selected?.id===event.id?null:event;}
 actionLabel(action:OperationAuditAction):string{return ({CREATE:'Creación',UPDATE:'Modificación',DEACTIVATE:'Desactivación',CANCEL:'Anulación',AUTHORIZE:'Autorización',ADJUST:'Ajuste',PAY:'Pago',COLLECT:'Cobro'} as Record<OperationAuditAction,string>)[action];}
 entityLabel(type:string):string{return ({PRODUCT:'Productos',PROVIDER:'Proveedores',CASH_REGISTER:'Caja',CASH_MOVEMENT:'Movimientos de caja',CUSTOMER_COLLECTION:'Cobros a clientes',SUPPLIER_PAYMENT:'Pagos a proveedores',BANK_MOVEMENT:'Movimientos bancarios',SUPPLIER_CHECK:'Cheques de proveedores',THIRD_PARTY_CHECK:'Cheques de terceros'} as Record<string,string>)[type]||type.replace(/_/g,' ').toLowerCase().replace(/^./,x=>x.toUpperCase());}
 userLabel(user:UsuarioEmpresa):string{const name=`${user.nombre||''} ${user.apellido||''}`.trim()||user.email;return `${name} (${user.email})${user.enabled?'':' · Inactivo'}`;}
 values(value:string|null):AuditValues{if(!value)return {};try{const parsed:unknown=JSON.parse(value);if(!parsed||typeof parsed!=='object'||Array.isArray(parsed))return {};return Object.fromEntries(Object.entries(parsed as AuditValues).filter(([key])=>!/(password|secret|token|authorization|credential)/i.test(key)));}catch{return {};}}
 changedFields(event:OperationAuditEvent):string[]{return [...new Set([...Object.keys(this.values(event.beforeValues)),...Object.keys(this.values(event.afterValues))])];} summary(event:OperationAuditEvent):string{const fields=this.changedFields(event);return fields.length?`Cambios: ${fields.slice(0,3).join(', ')}${fields.length>3?'…':''}`:`${this.actionLabel(event.action)} · ${this.entityLabel(event.entityType)}`;} display(value:unknown):string{if(value===null||value===undefined||value==='')return '—';return typeof value==='object'?JSON.stringify(value):String(value);} metadata(event:OperationAuditEvent):Array<{key:string;value:unknown}>{return Object.entries(this.values(event.metadata)).map(([key,value])=>({key,value}));}
 private localDateTime(date:Date):string{const offset=date.getTimezoneOffset()*60000;return new Date(date.getTime()-offset).toISOString().slice(0,16);} private errorMessage(error:HttpErrorResponse):string{if(error.status===0)return 'No se pudo conectar con el servidor. Verificá que Inventario Pixels esté en ejecución.';if(error.status===401)return 'La sesión venció. Iniciá sesión nuevamente.';if(error.status===403)return 'No tenés permiso para consultar el historial de actividad.';if(error.status===404)return 'El servidor actual no dispone del historial de actividad.';return 'El servidor no pudo cargar el historial de actividad. Intentá nuevamente.';} private readonly onVisibilityChange=():void=>{if(!document.hidden)this.refresh();};
}
