import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { WaiterSessionService } from '../../services/waiter-session.service';

export const waiterInterceptor: HttpInterceptorFn = (req, next) => {
  const sessions = inject(WaiterSessionService); const router = inject(Router);
  if (!req.url.startsWith('/api/v1/gastronomy/waiter/')) return next(req);
  if (req.url.endsWith('/auth/login')) return next(req);
  const token = sessions.token();
  return next(token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req).pipe(catchError((error: HttpErrorResponse) => {
    if (error.status === 401 || error.status === 403) { sessions.clear(); router.navigateByUrl('/mozo/login'); }
    return throwError(() => error);
  }));
};
