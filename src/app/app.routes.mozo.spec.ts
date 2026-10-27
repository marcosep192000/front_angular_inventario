import { routes } from './app.routes';
import { WaiterLoginComponent } from './pages/gastronomy-waiter/waiter-login.component';

describe('mobile waiter routes', () => {
  it('keeps /mozo/login public and before the wildcard route', () => {
    const loginIndex = routes.findIndex(route => route.path === 'mozo/login');
    const wildcardIndex = routes.findIndex(route => route.path === '**');
    const route = routes[loginIndex];

    expect(loginIndex).toBeGreaterThanOrEqual(0);
    expect(loginIndex).toBeLessThan(wildcardIndex);
    expect(route.component).toBe(WaiterLoginComponent);
    expect(route.canActivate).toBeUndefined();
  });
});
