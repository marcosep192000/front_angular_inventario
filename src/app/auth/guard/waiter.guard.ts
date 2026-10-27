import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { WaiterSessionService } from '../../services/waiter-session.service';
export const waiterGuard: CanActivateFn = () => { const session=inject(WaiterSessionService); return session.active() || inject(Router).parseUrl('/mozo/login'); };
