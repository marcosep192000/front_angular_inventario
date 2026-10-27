import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { SpinnerService } from '../../services/spinner.service';
import { finalize } from 'rxjs';

export const spinnerInterceptor: HttpInterceptorFn = (req, next) => {
  const spinner = inject(SpinnerService);
  const tieneSpinnerLocal = /\/purchase-orders(?:\/|\?|$)|\/(?:provider|supplier)(?:\/|\?|$)|\/(?:product|client)(?:\/|\?|$)/i.test(req.url);
  const tracked = req.method === 'GET' && req.url.includes('/api/') && !tieneSpinnerLocal && !/\/assets\/|\.(png|jpg|jpeg|svg|ico|css|js)(\?|$)/i.test(req.url);
  if (!tracked) return next(req);
  spinner.show();
  return next(req).pipe(finalize(() => spinner.hide()));
};
