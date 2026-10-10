import { of, throwError } from 'rxjs';
import { CloudOrderNotificationService } from './cloud-order-notification.service';

describe('CloudOrderNotificationService', () => {
  const page = (ids: number[], total = ids.length) => ({ contenido: ids.map(id => ({ id })), pagina: 0, tamanio: 50, totalElementos: total, totalPaginas: 1 } as any);
  let api: jasmine.SpyObj<any>;
  let toast: jasmine.SpyObj<any>;
  let token: jasmine.SpyObj<any>;
  let service: CloudOrderNotificationService;

  beforeEach(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' });
    sessionStorage.clear();
    localStorage.removeItem('pixels-cloud-order-alert-mode');
    localStorage.removeItem('pixels-cloud-order-alert-volume');
    api = jasmine.createSpyObj('CloudOrderService', ['list']);
    toast = jasmine.createSpyObj('ToastrService', ['info']);
    token = jasmine.createSpyObj('TokenService', ['isTokenValid', 'hasPermission', 'getAuthorities']);
    token.isTokenValid.and.returnValue(true);
    token.hasPermission.and.returnValue(true);
    token.getAuthorities.and.returnValue([]);
    service = new CloudOrderNotificationService(api, toast, token);
  });

  afterEach(() => service.stop(true));

  it('uses the first read as a silent baseline and counts both pending trays', () => {
    const alert = spyOn<any>(service, 'playAlert');
    api.list.and.returnValues(of(page([1], 1)), of(page([2], 1)));
    service.start();
    expect(service.pendingCount$.value).toBe(2);
    expect(toast.info).not.toHaveBeenCalled();
    expect(alert).not.toHaveBeenCalled();
  });

  it('alerts once for a batch of new orders and never repeats known ids', () => {
    spyOn<any>(service, 'playAlert');
    api.list.and.returnValues(of(page([1])), of(page([])));
    service.start();
    api.list.calls.reset();
    api.list.and.returnValues(of(page([1, 2, 3], 3)), of(page([])));
    service.refreshNow();
    expect(toast.info).toHaveBeenCalledTimes(1);
    expect(toast.info).toHaveBeenCalledWith('🔔 2 pedidos online nuevos recibidos');
    api.list.calls.reset();
    api.list.and.returnValues(of(page([1, 2, 3], 3)), of(page([])));
    service.refreshNow();
    expect(toast.info).toHaveBeenCalledTimes(1);
  });

  it('does not query Cloud orders without permission', () => {
    token.hasPermission.and.returnValue(false);
    token.getAuthorities.and.returnValue(['ROLE_USER']);
    service.start();
    expect(api.list).not.toHaveBeenCalled();
  });

  it('keeps sound disabled until an explicit operator action', () => {
    const alert = spyOn<any>(service, 'playAlert');
    api.list.and.returnValues(of(page([1])), of(page([])));
    service.start();
    api.list.calls.reset();
    api.list.and.returnValues(of(page([1, 2])), of(page([])));
    service.refreshNow();
    expect(alert).toHaveBeenCalled();
    expect(service.soundEnabled$.value).toBeFalse();
  });

  it('uses bell and Spanish voice together by default', () => {
    service.soundEnabled$.next(true);
    (service as any).started = true;
    (service as any).audioArmed = true;
    (service as any).voices = [{ lang: 'es-AR' } as SpeechSynthesisVoice];
    const bell = spyOn<any>(service, 'playBell');
    const speak = spyOn<any>(service, 'speak');
    (service as any).playAlert(1);
    expect(bell).toHaveBeenCalledTimes(1);
    expect(speak).toHaveBeenCalledWith('¡Atención! Nuevo pedido online', jasmine.anything());
  });

  it('honors voice-only and bell-only modes and falls back safely without Spanish voices', () => {
    service.soundEnabled$.next(true);
    (service as any).started = true;
    (service as any).audioArmed = true;
    (service as any).voices = [{ lang: 'es-ES' } as SpeechSynthesisVoice];
    const bell = spyOn<any>(service, 'playBell');
    const speak = spyOn<any>(service, 'speak');
    service.setMode('VOICE');
    (service as any).playAlert(2);
    expect(bell).not.toHaveBeenCalled();
    expect(speak).toHaveBeenCalledWith('¡Atención! Tenés 2 pedidos online nuevos', jasmine.anything());
    bell.calls.reset(); speak.calls.reset();
    service.setMode('BELL');
    (service as any).playAlert(1);
    expect(bell).toHaveBeenCalledTimes(1);
    expect(speak).not.toHaveBeenCalled();
    bell.calls.reset();
    service.setMode('VOICE');
    (service as any).voices = [{ lang: 'en-US' } as SpeechSynthesisVoice];
    (service as any).playAlert(1);
    expect(bell).toHaveBeenCalledTimes(1);
  });

  it('persists volume within the supported range', () => {
    service.setVolume(0.1);
    expect(service.volume$.value).toBe(0.2);
    service.setVolume(1.2);
    expect(service.volume$.value).toBe(1);
  });

  it('releases the HTTP lock after a temporary error so the next cycle detects orders', () => {
    api.list.and.returnValues(throwError(() => new Error('offline')), of(page([])));
    service.start();
    api.list.calls.reset();
    api.list.and.returnValues(of(page([7])), of(page([])));
    service.refreshNow();
    expect(api.list).toHaveBeenCalledTimes(2);
    expect(service.pendingCount$.value).toBe(1);
  });

  it('processes the visible alert before persisting a new id as recognized', () => {
    api.list.and.returnValues(of(page([1])), of(page([])));
    service.start();
    api.list.calls.reset();
    const alert = spyOn<any>(service, 'playAlert').and.callFake(() => {
      expect(sessionStorage.getItem('pixels-cloud-order-recognized-ids')).not.toContain('2');
    });
    api.list.and.returnValues(of(page([1, 2])), of(page([])));
    service.refreshNow();
    expect(alert).toHaveBeenCalledWith(1, true);
    expect(sessionStorage.getItem('pixels-cloud-order-recognized-ids')).toContain('2');
  });

  it('does not let a reminder interrupt a recent new-order alert', () => {
    const alert = spyOn<any>(service, 'playAlert');
    (service as any).lastNewAlertAt = Date.now();
    (service as any).playReminder();
    expect(alert).not.toHaveBeenCalled();
  });
});
