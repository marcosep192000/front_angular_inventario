import { FormBuilder } from '@angular/forms';
import { of, throwError } from 'rxjs';
import { AdministracionComponent } from './administracion.component';
import { AdministracionService } from '../../services/administracion.service';
import { TokenService } from '../../services/token.service';
import { ToastrService } from 'ngx-toastr';
import { UiRefreshService } from '../../services/ui-refresh.service';
import { LicenseService } from '../../services/license.service';
import { Router } from '@angular/router';
import { CajaService } from '../../services/caja.service';
import { Empresa } from '../../interfaces/administracion';

describe('AdministracionComponent empresa', () => {
  const empresa: Empresa = {
    id: 1,
    name: 'Empresa de prueba',
    nombreFantasia: 'Prueba',
    cuit: '30712345678',
    address: 'Calle 123',
    localidad: 'Resistencia',
    provincia: 'Chaco',
    codigoPostal: '3500',
    phone: '3624000000',
    email: 'empresa@prueba.com',
    ingresosBrutos: '123',
    inicioActividades: '2020-01-01',
    puntoVenta: 1,
    condicionIva: 'RESPONSABLE_INSCRIPTO',
    usuarios: [],
  };
  let api: jasmine.SpyObj<AdministracionService>;
  let token: jasmine.SpyObj<TokenService>;
  let toast: jasmine.SpyObj<ToastrService>;
  let router: jasmine.SpyObj<Router>;
  let component: AdministracionComponent;

  beforeEach(() => {
    api = jasmine.createSpyObj<AdministracionService>('AdministracionService', [
      'obtenerEmpresa',
      'guardarEmpresa',
      'obtenerLogo',
      'listarUsuarios',
      'obtenerFotoUsuario',
      'crearUsuario',
    ]);
    token = jasmine.createSpyObj<TokenService>('TokenService', [
      'getAuthorities',
      'hasPermission',
    ]);
    toast = jasmine.createSpyObj<ToastrService>('ToastrService', [
      'success',
      'error',
    ]);
    router = jasmine.createSpyObj<Router>('Router', ['navigate']);
    component = new AdministracionComponent(
      { consultar: () => of(false) } as any,
      new FormBuilder(),
      api,
      token,
      toast,
      jasmine.createSpyObj<UiRefreshService>('UiRefreshService', [
        'actualizarLogo',
      ]),
      { snapshot: null } as unknown as LicenseService,
      router,
      jasmine.createSpyObj<CajaService>('CajaService', ['getPuntosCaja', 'getConfiguracionPuntoCaja', 'getCajas', 'actualizarConfiguracionPuntoCaja']),
      jasmine.createSpyObj('TelegramNotificationService', ['test']),
      jasmine.createSpyObj('BackupAdminService', ['list']),
    );
  });

  it('carga una empresa existente', () => {
    api.obtenerEmpresa.and.returnValue(of(empresa));
    component.cargarEmpresa();
    expect(component.empresaExiste).toBeTrue();
    expect(component.empresaForm.controls.name.value).toBe(empresa.name);
  });

  it('usa inicial segura para usuarios históricos con campos nulos o vacíos', () => {
    expect(component.inicialUsuario({ nombre: null, apellido: '  Pérez ', email: null })).toBe('P');
    expect(component.inicialUsuario({ nombre: ' ', apellido: null, email: 'usuario@test.local' })).toBe('U');
    expect(component.inicialUsuario({ nombre: null, apellido: '  ', email: null })).toBe('U');
  });

  it('no consulta fotos inexistentes y conserva usuarios históricos administrables', () => {
    const historico = { id: 8, nombre: null, apellido: null, email: null, role: 'VENDEDOR' as const, enabled: true, empresaId: 1, fotoUrl: null };
    api.listarUsuarios.and.returnValue(of([historico]));
    component.cargarUsuarios();
    component.editarUsuario(historico);
    expect(component.usuarios).toEqual([historico]);
    expect(component.editandoUsuario).toBe(historico);
    expect(api.obtenerFotoUsuario).not.toHaveBeenCalled();
  });

  it('permite crear consecutivamente segundo y tercer usuario con datos válidos', () => {
    const second = { id: 2, nombre: 'Segundo', apellido: 'Usuario', email: 'segundo@test.local', role: 'VENDEDOR' as const, enabled: true, empresaId: 1 };
    const third = { id: 3, nombre: 'Tercer', apellido: 'Usuario', email: 'tercero@test.local', role: 'VENDEDOR' as const, enabled: true, empresaId: 1 };
    component.esAdmin = true;
    api.crearUsuario.and.returnValues(of(second), of(third));
    api.listarUsuarios.and.returnValue(of([second, third]));
    component.usuarioForm.patchValue({ nombre: second.nombre, apellido: second.apellido, email: second.email, password: 'Clave123' });
    component.guardarUsuario();
    component.usuarioForm.patchValue({ nombre: third.nombre, apellido: third.apellido, email: third.email, password: 'Clave123' });
    component.guardarUsuario();
    expect(api.crearUsuario).toHaveBeenCalledTimes(2);
    expect(component.usuarios).toEqual([second, third]);
  });

  it('carga y guarda el perfil retail clothing con sus enums', () => {
    api.obtenerEmpresa.and.returnValue(of({ ...empresa, businessType: 'RETAIL', businessSegment: 'CLOTHING' }));
    component.cargarEmpresa();
    expect(component.empresaForm.controls.businessType.value).toBe('RETAIL');
    expect(component.empresaForm.controls.businessSegment.value).toBe('CLOTHING');
    expect(component.segmentosDisponibles.map(item => item.value)).toEqual(['GENERAL', 'CLOTHING', 'FOOTWEAR', 'HARDWARE', 'KIOSK', 'AUTO_PARTS']);
    component.esAdmin = true;
    api.guardarEmpresa.and.returnValue(of({ ...empresa, businessType: 'RETAIL', businessSegment: 'CLOTHING' }));
    component.guardarEmpresa();
    expect(api.guardarEmpresa.calls.mostRecent().args[0]).toEqual(jasmine.objectContaining({ businessType: 'RETAIL', businessSegment: 'CLOTHING' }));
  });

  it('muestra sólo los rubros de gastronomía y fitness y normaliza al cambiar tipo', () => {
    component.empresaForm.controls.businessType.setValue('GASTRONOMY');
    component.alCambiarTipoNegocio();
    expect(component.empresaForm.controls.businessSegment.value).toBe('RESTAURANT');
    expect(component.segmentosDisponibles.map(item => item.value)).toEqual(['RESTAURANT', 'FAST_FOOD', 'PIZZERIA', 'BAKERY', 'CAFE']);
    component.empresaForm.controls.businessType.setValue('FITNESS');
    component.alCambiarTipoNegocio();
    expect(component.empresaForm.controls.businessSegment.value).toBe('GYM');
    expect(component.segmentosDisponibles.map(item => item.value)).toEqual(['GYM']);
    component.empresaForm.controls.businessType.setValue('RETAIL');
    component.alCambiarTipoNegocio();
    expect(component.empresaForm.controls.businessSegment.value).toBe('GENERAL');
  });

  it('conserva un segmento válido durante carga y usa defaults para backend antiguo', () => {
    api.obtenerEmpresa.and.returnValue(of({ ...empresa, businessType: 'FITNESS', businessSegment: 'GYM' }));
    component.cargarEmpresa();
    expect(component.empresaForm.controls.businessSegment.value).toBe('GYM');
    api.obtenerEmpresa.and.returnValue(of(empresa));
    component.cargarEmpresa();
    expect(component.empresaForm.controls.businessType.value).toBe('RETAIL');
    expect(component.empresaForm.controls.businessSegment.value).toBe('GENERAL');
  });

  it('mantiene el formulario vacío cuando todavía no existe empresa', () => {
    api.obtenerEmpresa.and.returnValue(throwError(() => ({ status: 400 })));
    component.cargarEmpresa();
    expect(component.empresaExiste).toBeFalse();
    expect(component.empresaForm.controls.name.value).toBe('');
  });

  it('requiere razón social y CUIT', () => {
    component.empresaForm.controls.name.setValue('');
    component.empresaForm.controls.cuit.setValue('');
    expect(component.empresaForm.controls.name.hasError('required')).toBeTrue();
    expect(component.empresaForm.controls.cuit.hasError('required')).toBeTrue();
  });

  it('rechaza email inválido', () => {
    component.empresaForm.controls.email.setValue('correo-invalido');
    expect(component.empresaForm.controls.email.hasError('email')).toBeTrue();
  });

  it('rechaza fecha futura', () => {
    component.empresaForm.controls.inicioActividades.setValue('2999-01-01');
    expect(
      component.empresaForm.controls.inicioActividades.hasError('futureDate'),
    ).toBeTrue();
  });

  it('rechaza un punto de venta inválido', () => {
    component.empresaForm.controls.puntoVenta.setValue(0);
    expect(
      component.empresaForm.controls.puntoVenta.hasError('min'),
    ).toBeTrue();
  });

  it('formatea CUIT ingresado sólo con números', () => {
    component.empresaForm.controls.cuit.setValue('30712345678');
    component.formatearCuit();
    expect(component.empresaForm.controls.cuit.value).toBe('30-71234567-8');
  });

  it('guarda la configuración inicial y bloquea duplicación mientras procesa', () => {
    component.esAdmin = true;
    component.empresaForm.patchValue(empresa);
    api.guardarEmpresa.and.returnValue(of(empresa));
    component.guardarEmpresa();
    expect(api.guardarEmpresa).toHaveBeenCalledTimes(1);
    expect(component.empresaExiste).toBeTrue();
    expect(toast.success).toHaveBeenCalledWith(
      'Empresa actualizada correctamente.',
    );
  });

  it('actualiza una empresa existente por el mismo endpoint único', () => {
    component.esAdmin = true;
    component.empresaExiste = true;
    component.empresaForm.patchValue(empresa);
    api.guardarEmpresa.and.returnValue(of({ ...empresa, name: 'Actualizada' }));
    component.guardarEmpresa();
    expect(component.empresaForm.controls.name.value).toBe('Actualizada');
  });

  it('muestra el error seguro del backend', () => {
    component.esAdmin = true;
    component.empresaForm.patchValue(empresa);
    api.guardarEmpresa.and.returnValue(
      throwError(() => ({ error: { error: 'Datos inválidos' } })),
    );
    component.guardarEmpresa();
    expect(toast.error).toHaveBeenCalledWith('Datos inválidos');
  });

  it('identifica campos faltantes para ARCA y respeta su permiso', () => {
    component.empresaForm.patchValue({ ...empresa, localidad: '' });
    expect(component.empresaFiscalCompleta).toBeFalse();
    expect(
      component.camposArca.find((field) => field.label === 'Localidad')
        ?.completo,
    ).toBeFalse();
    component.puedeConfigurarArca = true;
    component.configurarArca();
    expect(router.navigate).toHaveBeenCalledWith([
      '/dashboard/administracion/arca',
    ]);
  });
});
