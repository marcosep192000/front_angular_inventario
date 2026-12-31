import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environments } from '../../environments/environments';
import { TelegramNotificationConfiguration, TelegramNotificationConfigurationRequest } from '../interfaces/telegram-notifications';

@Injectable({ providedIn: 'root' })
export class TelegramNotificationService {
  private readonly url = `${environments.baseURL}telegram/notificaciones`;
  constructor(private readonly http: HttpClient) {}

  configuration(): Observable<TelegramNotificationConfiguration> { return this.http.get<TelegramNotificationConfiguration>(`${this.url}/configuracion`); }
  save(request: TelegramNotificationConfigurationRequest): Observable<TelegramNotificationConfiguration> { return this.http.put<TelegramNotificationConfiguration>(`${this.url}/configuracion`, request); }
  test(): Observable<void> { return this.http.post<void>(`${this.url}/prueba`, {}); }
}
