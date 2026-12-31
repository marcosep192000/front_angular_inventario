import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environments } from '../../environments/environments';
import { CompanyResponse, Empresa, EmpresaRequest, PermisoCatalogo, PermisosUsuarioRequest, PermisosUsuarioResponse, UsuarioEmpresa, UsuarioEmpresaRequest } from '../interfaces/administracion';
@Injectable({ providedIn: 'root' })
export class AdministracionService {
  private readonly url = `${environments.baseURL}company`;
  constructor(private readonly http: HttpClient) {}
  obtenerEmpresa(): Observable<Empresa> { return this.http.get<Empresa>(`${this.url}/configuracion`); }
  guardarEmpresa(request: EmpresaRequest): Observable<Empresa> { return this.http.put<Empresa>(`${this.url}/configuracion`, request); }
  listarUsuarios(): Observable<UsuarioEmpresa[]> { return this.http.get<UsuarioEmpresa[]>(`${this.url}/usuarios`); }
  crearUsuario(request: UsuarioEmpresaRequest): Observable<UsuarioEmpresa> { return this.http.post<UsuarioEmpresa>(`${this.url}/usuarios`, request); }
  actualizarUsuario(id: number, request: UsuarioEmpresaRequest): Observable<UsuarioEmpresa> { return this.http.put<UsuarioEmpresa>(`${this.url}/usuarios/${id}`, request); }
  eliminarUsuario(id: number): Observable<void> { return this.http.delete<void>(`${this.url}/usuarios/${id}`); }
  cargarLogo(file: File): Observable<CompanyResponse> { const data = new FormData(); data.append('file', file); return this.http.post<CompanyResponse>(`${this.url}/configuracion/logo`, data); }
  obtenerLogo(): Observable<Blob> { return this.http.get(`${this.url}/configuracion/logo?t=${Date.now()}`, { responseType: 'blob' }); }
  eliminarLogo(): Observable<void> { return this.http.delete<void>(`${this.url}/configuracion/logo`); }
  cargarFotoUsuario(id: number, file: File): Observable<UsuarioEmpresa> { const data = new FormData(); data.append('file', file); return this.http.post<UsuarioEmpresa>(`${this.url}/usuarios/${id}/foto`, data); }
  obtenerFotoUsuario(id: number): Observable<Blob> { return this.http.get(`${this.url}/usuarios/${id}/foto?t=${Date.now()}`, { responseType: 'blob' }); }
  eliminarFotoUsuario(id: number): Observable<void> { return this.http.delete<void>(`${this.url}/usuarios/${id}/foto`); }
  listarPermisos(): Observable<string[]> { return this.http.get<string[]>(`${this.url}/permisos`); }
  catalogoPermisos(): Observable<PermisoCatalogo[]> { return this.http.get<PermisoCatalogo[]>(`${this.url}/permisos/catalogo`); }
  obtenerPermisosUsuario(id: number): Observable<PermisosUsuarioResponse> { return this.http.get<PermisosUsuarioResponse>(`${this.url}/usuarios/${id}/permisos`); }
  guardarPermisosUsuario(id: number, request: PermisosUsuarioRequest): Observable<PermisosUsuarioResponse> { return this.http.put<PermisosUsuarioResponse>(`${this.url}/usuarios/${id}/permisos`, request); }
  configurarPinMozo(id: number, pin: string | null, enabled: boolean): Observable<void> {
    return this.http.put<void>(`${environments.baseURL}gastronomy/waiter/auth/users/${id}/pin?enabled=${enabled}`, enabled ? { pin } : {});
  }
  listarMozos(): Observable<UsuarioEmpresa[]> { return this.http.get<UsuarioEmpresa[]>(`${environments.baseURL}gastronomy/waiter/admin/users`); }
  crearMozo(request: UsuarioEmpresaRequest): Observable<UsuarioEmpresa> { return this.http.post<UsuarioEmpresa>(`${environments.baseURL}gastronomy/waiter/admin/users`, request); }
  actualizarMozo(id: number, request: UsuarioEmpresaRequest): Observable<UsuarioEmpresa> { return this.http.put<UsuarioEmpresa>(`${environments.baseURL}gastronomy/waiter/admin/users/${id}`, request); }
  configurarPinMozoAdministrado(id: number, pin: string | null, enabled: boolean): Observable<void> { return this.http.put<void>(`${environments.baseURL}gastronomy/waiter/admin/users/${id}/pin?enabled=${enabled}`, enabled ? { pin } : {}); }
}
