import { TokenService } from './token.service';
import { Router } from '@angular/router';

describe('TokenService', () => {
  let router: jasmine.SpyObj<Router>;

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    router = jasmine.createSpyObj<Router>('Router', ['navigateByUrl']);
  });

  afterEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('does not redirect a public route when no administrative session exists', () => {
    const service = new TokenService(router);

    expect(router.navigateByUrl).not.toHaveBeenCalled();
    expect(service.isTokenValid()).toBeFalse();
  });

  it('keeps explicit administrative logout redirecting to /login', () => {
    const service = new TokenService(router);

    service.logOut();

    expect(router.navigateByUrl).toHaveBeenCalledWith('/login');
  });
});
