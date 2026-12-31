import { EnvasesService } from '../envases/envases.service';
import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import {
  FormBuilder,
  AbstractControl,
  FormsModule,
  ReactiveFormsModule,
  Validators,
  ValidationErrors,
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatTabsModule } from '@angular/material/tabs';
import { ToastrService } from 'ngx-toastr';
import { AdministracionService } from '../../services/administracion.service';
import { RolUsuario, UsuarioEmpresa } from '../../interfaces/administracion';
import { TokenService } from '../../services/token.service';
import { UiRefreshService } from '../../services/ui-refresh.service';
import { LicenseService } from '../../services/license.service';
import { CajaService } from '../../services/caja.service';
import { TelegramNotificationService } from '../../services/telegram-notification.service';
import { TelegramNotificationConfigurationRequest } from '../../interfaces/telegram-notifications';
import { PuntoCaja } from '../../interfaces/punto-caja';
import { HttpErrorResponse } from '@angular/common/http';
import { applyDuplicateResourceError } from '../../shared/forms/duplicate-resource-error';
import { finalize } from 'rxjs';
import { Router } from '@angular/router';
import { BackupAdminService, BackupFile } from '../../services/backup-admin.service';
import {
  CondicionIvaEmpresa,
  BusinessSegment,
  BusinessType,
  EmpresaRequest,
} from '../../interfaces/administracion';

function fechaNoFutura(control: AbstractControl): ValidationErrors | null {
  if (!control.value) return null;
  return String(control.value) <= new Date().toISOString().slice(0, 10)
    ? null
    : { futureDate: true };
}

@Component({
  selector: 'app-administracion',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    MatTabsModule,
    MatButtonModule,
    MatIconModule,
    MatInputModule,
    MatSelectModule,
    MatSlideToggleModule,
  ],
  templateUrl: './administracion.component.html',
  styleUrl: './administracion.component.css',
})
export class AdministracionComponent implements OnInit {
  readonly businessTypes: { value: BusinessType; label: string }[] = [
    { value: 'RETAIL', label: 'Comercio' },
    { value: 'GASTRONOMY', label: 'Gastronomía' },
    { value: 'FITNESS', label: 'Fitness' },
  ];
  readonly businessSegments: Record<BusinessType, { value: BusinessSegment; label: string }[]> = {
    RETAIL: [
      { value: 'GENERAL', label: 'General' }, { value: 'CLOTHING', label: 'Indumentaria' },
      { value: 'FOOTWEAR', label: 'Calzado' }, { value: 'HARDWARE', label: 'Ferretería / Corralón' },
      { value: 'KIOSK', label: 'Kiosco / Minimercado' }, { value: 'AUTO_PARTS', label: 'Repuestos' },
    ],
    GASTRONOMY: [
      { value: 'RESTAURANT', label: 'Restaurante' }, { value: 'FAST_FOOD', label: 'Comidas rápidas' },
      { value: 'PIZZERIA', label: 'Pizzería' }, { value: 'BAKERY', label: 'Panadería' }, { value: 'CAFE', label: 'Cafetería' },
    ],
    FITNESS: [{ value: 'GYM', label: 'Gimnasio' }],
  };
  readonly hoy = new Date().toISOString().slice(0, 10);
  readonly condicionesIva: { value: CondicionIvaEmpresa; label: string }[] = [
    { value: 'RESPONSABLE_INSCRIPTO', label: 'Responsable inscripto' },
    { value: 'MONOTRIBUTISTA', label: 'Monotributista' },
    { value: 'EXENTO', label: 'Exento' },
    { value: 'CONSUMIDOR_FINAL', label: 'Consumidor final' },
  ];
  readonly provincias = [
    'Buenos Aires',
    'Catamarca',
    'Chaco',
    'Chubut',
    'Ciudad Autónoma de Buenos Aires',
    'Córdoba',
    'Corrientes',
    'Entre Ríos',
    'Formosa',
    'Jujuy',
    'La Pampa',
    'La Rioja',
    'Mendoza',
    'Misiones',
    'Neuquén',
    'Río Negro',
    'Salta',
    'San Juan',
    'San Luis',
    'Santa Cruz',
    'Santa Fe',
    'Santiago del Estero',
    'Tierra del Fuego',
    'Tucumán',
  ];
  readonly roles: RolUsuario[] = ['ADMIN', 'VENDEDOR', 'COMPRADOR'];
  esAdmin = false;
  puedeConfigurarArca = false;
  cargandoEmpresa = true;
  guardandoEmpresa = false;
  guardandoEnvases = false;
  cambiarEnvases(value = !this.envases.activo()): void {
    if (!this.esAdmin || this.guardandoEnvases || this.empresaForm.controls.businessType.value !== 'RETAIL') return;
    this.guardandoEnvases = true;
    this.envases.configurar(value).pipe(finalize(() => this.guardandoEnvases=false)).subscribe({
      next: () => this.toastr.success('Configuración de envases actualizada.'),
      error: err => this.toastr.error(err.status===409
        ? 'Hay préstamos pendientes. Registrá las devoluciones antes de desactivar el control de envases.'
        : 'No se pudo cambiar la configuración de envases.')
    });
  }
  empresaExiste = false;
  usuarios: UsuarioEmpresa[] = [];
  editandoUsuario: UsuarioEmpresa | null = null;
  logoSrc: string | null = null;
  fotosUsuarios: Record<number, string> = {};
  puntosCaja: PuntoCaja[] = [];
  puntoCajaSeleccionado: number | null = null;
  configuracionTurnos = { modalidad: 'INDIVIDUAL' as 'INDIVIDUAL'|'COMPARTIDA', turnosHabilitados: false };
  cajaAbiertaEnPunto = false;
  guardandoTurnos = false;
  cargandoTelegram = false;
  guardandoTelegram = false;
  probandoTelegram = false;
  tokenTelegramConfigurado = false;
  pruebaTelegram: 'ok' | 'error' | null = null;
  backups: BackupFile[] = []; cargandoBackups = false; creandoBackup = false;
  telegramForm = this.fb.group({
    habilitado: [false], token: ['', Validators.maxLength(4096)], chatId: ['', Validators.maxLength(100)],
    enviarCierreCaja: [false], enviarCierreTurno: [false], enviarBajoStock: [false],
    frecuenciaBajoStockMinutos: [60, [Validators.required, Validators.min(5), Validators.max(10080)]],
  });
  empresaForm = this.fb.group({
    name: ['', [Validators.required, Validators.maxLength(120)]],
    nombreFantasia: ['', Validators.maxLength(80)],
    cuit: [
      '',
      [Validators.required, Validators.pattern(/^(?:\d{11}|\d{2}-\d{8}-\d)$/)],
    ],
    address: ['', [Validators.required, Validators.maxLength(80)]],
    localidad: ['', Validators.maxLength(80)],
    provincia: ['', Validators.maxLength(80)],
    codigoPostal: ['', Validators.maxLength(12)],
    phone: ['', [Validators.required, Validators.maxLength(30)]],
    email: ['', [Validators.email, Validators.maxLength(120)]],
    ingresosBrutos: ['', Validators.maxLength(30)],
    inicioActividades: ['', fechaNoFutura],
    puntoVenta: [
      1,
      [Validators.required, Validators.min(1), Validators.max(99999)],
    ],
    sitioWeb: ['', Validators.maxLength(120)],
    condicionIva: [
      'RESPONSABLE_INSCRIPTO' as CondicionIvaEmpresa,
      Validators.required,
    ],
    businessType: ['RETAIL' as BusinessType, Validators.required],
    businessSegment: ['GENERAL' as BusinessSegment, Validators.required],
  });
  usuarioForm = this.fb.group({
    nombre: ['', Validators.required],
    apellido: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
    password: [''],
    pais: ['Argentina'],
    role: ['VENDEDOR' as RolUsuario, Validators.required],
    enabled: [true],
  });
  constructor(
    readonly envases: EnvasesService,
    private readonly fb: FormBuilder,
    private readonly api: AdministracionService,
    private readonly token: TokenService,
    private readonly toastr: ToastrService,
    private readonly uiRefresh: UiRefreshService,
    public readonly license: LicenseService,
    private readonly router: Router,
    private readonly cajas: CajaService,
    private readonly telegram: TelegramNotificationService,
    private readonly backupApi: BackupAdminService,
  ) {}
  get segmentosDisponibles(): { value: BusinessSegment; label: string }[] {
    return this.businessSegments[this.empresaForm.controls.businessType.value || 'RETAIL'];
  }
  ngOnInit(): void {
    this.esAdmin = this.token
      .getAuthorities()
      .some((rol: string) => rol === 'ADMIN' || rol === 'ROLE_ADMIN');
    this.puedeConfigurarArca = this.token.hasPermission('ARCA_CONFIGURAR');
    this.cargarEmpresa();
    if (this.esAdmin) this.cargarUsuarios();
    if (this.esAdmin) this.cargarPuntosCaja();
    if (this.esAdmin) this.cargarTelegram();
    if (this.esAdmin) this.cargarBackups();
  }
  cargarBackups(): void { this.cargandoBackups=true;this.backupApi.list().pipe(finalize(()=>this.cargandoBackups=false)).subscribe({next:b=>this.backups=b,error:()=>this.toastr.error('No se pudieron cargar los respaldos.')}); }
  crearBackup(): void { if(this.creandoBackup||!confirm('¿Crear un respaldo de la base de datos ahora?'))return;this.creandoBackup=true;this.backupApi.create().pipe(finalize(()=>this.creandoBackup=false)).subscribe({next:()=>{this.toastr.success('Respaldo creado y validado.');this.cargarBackups();},error:e=>this.toastr.error(e?.error?.message||'No se pudo crear el respaldo.')}); }
  descargarBackup(backup: BackupFile): void { this.backupApi.download(backup.name).subscribe({next:file=>{const url=URL.createObjectURL(file),link=document.createElement('a');link.href=url;link.download=backup.name;link.click();URL.revokeObjectURL(url);},error:()=>this.toastr.error('No se pudo descargar el respaldo.')}); }
  cargarTelegram(): void { this.cargandoTelegram=true;this.telegram.configuration().pipe(finalize(()=>this.cargandoTelegram=false)).subscribe({next:c=>{this.tokenTelegramConfigurado=c.tokenConfigurado;this.pruebaTelegram=null;this.telegramForm.reset({...c,token:'',chatId:c.chatId||'',frecuenciaBajoStockMinutos:c.frecuenciaBajoStockMinutos||60},{emitEvent:false});},error:()=>this.toastr.error('No se pudo cargar la configuración de Telegram.')}); }
  guardarTelegram(): void { if(!this.esAdmin||this.guardandoTelegram||this.telegramForm.invalid){this.telegramForm.markAllAsTouched();return;}const v=this.telegramForm.getRawValue();const request:TelegramNotificationConfigurationRequest={habilitado:!!v.habilitado,chatId:(v.chatId||'').trim()||null,enviarCierreCaja:!!v.enviarCierreCaja,enviarCierreTurno:!!v.enviarCierreTurno,enviarBajoStock:!!v.enviarBajoStock,frecuenciaBajoStockMinutos:Number(v.frecuenciaBajoStockMinutos)};if((v.token||'').trim())request.token=(v.token||'').trim();this.guardandoTelegram=true;this.telegram.save(request).pipe(finalize(()=>this.guardandoTelegram=false)).subscribe({next:c=>{this.tokenTelegramConfigurado=c.tokenConfigurado;this.pruebaTelegram=null;this.telegramForm.patchValue({...c,token:'',chatId:c.chatId||''},{emitEvent:false});this.toastr.success('Configuración de Telegram guardada.');},error:e=>this.toastr.error(e?.error?.message||e?.error?.error||'No se pudo guardar la configuración de Telegram.')}); }
  probarTelegram(): void { if(!this.esAdmin||this.probandoTelegram)return;this.probandoTelegram=true;this.pruebaTelegram=null;this.telegram.test().pipe(finalize(()=>this.probandoTelegram=false)).subscribe({next:()=>{this.pruebaTelegram='ok';this.toastr.success('Conexión con Telegram verificada.');},error:e=>{this.pruebaTelegram='error';this.toastr.error(e?.error?.message||e?.error?.error||'No se pudo verificar la conexión con Telegram.');}}); }
  cargarPuntosCaja(): void { this.cajas.getPuntosCaja().subscribe({next:puntos=>{this.puntosCaja=puntos;this.puntoCajaSeleccionado=puntos[0]?.id??null;this.cargarConfiguracionTurnos();},error:()=>this.toastr.error('No se pudieron cargar los Puntos de Caja.')}); }
  cargarConfiguracionTurnos(): void { if(!this.puntoCajaSeleccionado)return; this.cajas.getConfiguracionPuntoCaja(this.puntoCajaSeleccionado).subscribe({next:config=>{this.configuracionTurnos={modalidad:config.modalidad,turnosHabilitados:config.turnosHabilitados};this.cajas.getCajas(this.puntoCajaSeleccionado).subscribe({next:()=>this.cajaAbiertaEnPunto=true,error:()=>this.cajaAbiertaEnPunto=false});},error:()=>this.toastr.error('No se pudo cargar la configuración de turnos.')}); }
  guardarConfiguracionTurnos(): void { if(!this.puntoCajaSeleccionado||this.cajaAbiertaEnPunto||this.guardandoTurnos)return;this.guardandoTurnos=true;this.cajas.actualizarConfiguracionPuntoCaja(this.puntoCajaSeleccionado,this.configuracionTurnos).pipe(finalize(()=>this.guardandoTurnos=false)).subscribe({next:config=>{this.configuracionTurnos={modalidad:config.modalidad,turnosHabilitados:config.turnosHabilitados};const punto=this.puntosCaja.find(p=>p.id===this.puntoCajaSeleccionado);if(punto){punto.modalidad=config.modalidad;punto.turnosHabilitados=config.turnosHabilitados;}this.toastr.success('Configuración de turnos actualizada.');},error:error=>{this.toastr.error(error?.error?.message||error?.error?.error||'No se pudo actualizar la configuración.');this.cargarConfiguracionTurnos();}}); }
  cargarEmpresa(): void {
    this.cargandoEmpresa = true;
    this.api
      .obtenerEmpresa()
      .pipe(finalize(() => (this.cargandoEmpresa = false)))
      .subscribe({
        next: (empresa) => {
          this.empresaExiste = true;
          this.envases.consultar(empresa.businessType === 'RETAIL').subscribe();
          this.empresaForm.patchValue({
            ...empresa,
            businessType: empresa.businessType || 'RETAIL',
            businessSegment: empresa.businessSegment || 'GENERAL',
          }, { emitEvent: false });
          this.normalizarSegmento();
          if (empresa.logoUrl) this.cargarLogo();
          else this.logoSrc = null;
        },
        error: (error) => {
          this.empresaExiste = false;
          if (error.status !== 400)
            this.toastr.error('No se pudo cargar la configuración de empresa.');
        },
      });
  }
  cargarUsuarios(): void {
    this.api.listarUsuarios().subscribe({
      next: (usuarios) => {
        this.usuarios = usuarios;
        usuarios.filter((usuario) => !!usuario.fotoUrl).forEach((usuario) => this.cargarFoto(usuario.id));
      },
      error: () => this.toastr.error('No se pudieron cargar los usuarios.'),
    });
  }
  cargarLogo(): void {
    this.api.obtenerLogo().subscribe({
      next: (blob) => (this.logoSrc = URL.createObjectURL(blob)),
      error: () => (this.logoSrc = null),
    });
  }
  cargarFoto(id: number): void {
    this.api.obtenerFotoUsuario(id).subscribe({
      next: (blob) => (this.fotosUsuarios[id] = URL.createObjectURL(blob)),
      error: () => undefined,
    });
  }
  inicialUsuario(usuario: Pick<UsuarioEmpresa, 'nombre' | 'apellido' | 'email'>): string {
    for (const value of [usuario.nombre, usuario.apellido, usuario.email]) {
      const text = String(value ?? '').trim();
      if (text) return text.charAt(0).toLocaleUpperCase('es-AR');
    }
    return 'U';
  }
  validarArchivo(file: File): boolean {
    const permitido = ['image/jpeg', 'image/png', 'image/webp'].includes(
      file.type,
    );
    if (!permitido || file.size > 5 * 1024 * 1024) {
      this.toastr.warning('Usá JPG, PNG o WEBP de hasta 5 MB.');
      return false;
    }
    return true;
  }
  alCambiarLogo(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file || !this.validarArchivo(file)) return;
    this.api.cargarLogo(file).subscribe({
      next: () => {
        this.cargarLogo();
        this.uiRefresh.actualizarLogo();
        this.toastr.success('Logo actualizado.');
      },
      error: (error) =>
        this.toastr.error(error?.error?.error || 'No se pudo cargar el logo.'),
    });
  }
  eliminarLogo(): void {
    this.api.eliminarLogo().subscribe({
      next: () => {
        this.logoSrc = null;
        this.uiRefresh.actualizarLogo();
        this.toastr.success('Logo eliminado.');
      },
    });
  }
  alCambiarFoto(usuario: UsuarioEmpresa, event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file || !this.validarArchivo(file)) return;
    this.api.cargarFotoUsuario(usuario.id, file).subscribe({
      next: () => {
        this.cargarFoto(usuario.id);
        this.uiRefresh.actualizarFotoUsuario();
        this.toastr.success('Foto actualizada.');
      },
      error: (error) =>
        this.toastr.error(error?.error?.error || 'No se pudo cargar la foto.'),
    });
  }
  eliminarFoto(usuario: UsuarioEmpresa): void {
    this.api.eliminarFotoUsuario(usuario.id).subscribe({
      next: () => {
        const foto = this.fotosUsuarios[usuario.id];
        if (foto) URL.revokeObjectURL(foto);
        delete this.fotosUsuarios[usuario.id];
        this.uiRefresh.actualizarFotoUsuario();
        this.toastr.success('Foto eliminada.');
      },
      error: (error) =>
        this.toastr.error(
          error?.error?.error || 'No se pudo eliminar la foto.',
        ),
    });
  }
  guardarEmpresa(): void {
    if (!this.esAdmin || this.guardandoEmpresa || this.empresaForm.invalid) {
      this.empresaForm.markAllAsTouched();
      return;
    }
    this.guardandoEmpresa = true;
    const value = this.empresaForm.getRawValue();
    const request: EmpresaRequest = {
      name: value.name || '',
      nombreFantasia: value.nombreFantasia || undefined,
      cuit: value.cuit || '',
      address: value.address || '',
      localidad: value.localidad || undefined,
      provincia: value.provincia || undefined,
      codigoPostal: value.codigoPostal || undefined,
      phone: value.phone || '',
      email: value.email || undefined,
      ingresosBrutos: value.ingresosBrutos || undefined,
      inicioActividades: value.inicioActividades || undefined,
      puntoVenta: Number(value.puntoVenta),
      sitioWeb: value.sitioWeb || undefined,
      condicionIva: value.condicionIva || undefined,
      businessType: value.businessType || 'RETAIL',
      businessSegment: value.businessSegment || 'GENERAL',
    };
    this.api
      .guardarEmpresa(request)
      .pipe(finalize(() => (this.guardandoEmpresa = false)))
      .subscribe({
        next: (empresa) => {
          this.empresaExiste = true;
          this.envases.consultar(empresa.businessType === 'RETAIL').subscribe();
          this.empresaForm.patchValue(empresa);
          this.toastr.success('Empresa actualizada correctamente.');
        },
        error: (error) =>
          this.toastr.error(
            error?.error?.error || 'No se pudo guardar la empresa.',
          ),
      });
  }
  alCambiarTipoNegocio(): void {
    this.normalizarSegmento();
  }
  private normalizarSegmento(): void {
    const type = this.empresaForm.controls.businessType.value || 'RETAIL';
    const segment = this.empresaForm.controls.businessSegment.value;
    if (!this.businessSegments[type].some((item) => item.value === segment)) {
      this.empresaForm.controls.businessSegment.setValue(this.businessSegments[type][0].value);
    }
  }
  formatearCuit(): void {
    const control = this.empresaForm.controls.cuit;
    const digits = (control.value || '').replace(/\D/g, '').slice(0, 11);
    const formatted =
      digits.length > 10
        ? `${digits.slice(0, 2)}-${digits.slice(2, 10)}-${digits.slice(10)}`
        : digits;
    control.setValue(formatted, { emitEvent: false });
  }
  get camposArca(): { label: string; completo: boolean }[] {
    const v = this.empresaForm.getRawValue();
    return [
      { label: 'Razón social', completo: !!v.name?.trim() },
      { label: 'CUIT', completo: this.empresaForm.controls.cuit.valid },
      { label: 'Condición IVA', completo: !!v.condicionIva },
      { label: 'Domicilio', completo: !!v.address?.trim() },
      { label: 'Localidad', completo: !!v.localidad?.trim() },
      { label: 'Punto de venta', completo: Number(v.puntoVenta) > 0 },
    ];
  }
  get empresaFiscalCompleta(): boolean {
    return this.camposArca.every((campo) => campo.completo);
  }
  configurarArca(): void {
    void this.router.navigate(['/dashboard/administracion/arca']);
  }
  editarUsuario(usuario?: UsuarioEmpresa): void {
    this.editandoUsuario = usuario || null;
    this.usuarioForm.reset(
      usuario
        ? { ...usuario, password: '' }
        : { pais: 'Argentina', role: 'VENDEDOR', enabled: true, password: '' },
    );
  }
  guardarUsuario(): void {
    if (!this.editandoUsuario && this.limiteUsuariosAlcanzado) {
      this.toastr.warning(
        'Alcanzaste el límite de usuarios permitido por tu plan.',
      );
      return;
    }
    if (!this.esAdmin || this.usuarioForm.invalid) {
      this.usuarioForm.markAllAsTouched();
      return;
    }
    const valor = this.usuarioForm.getRawValue();
    if (
      !this.editandoUsuario &&
      (!valor.password || valor.password.length < 6)
    ) {
      this.toastr.warning('La contraseña debe tener al menos 6 caracteres.');
      return;
    }
    const request = { ...valor, password: valor.password || null } as any;
    const operacion = this.editandoUsuario
      ? this.api.actualizarUsuario(this.editandoUsuario.id, request)
      : this.api.crearUsuario(request);
    operacion.subscribe({
      next: () => {
        this.toastr.success(
          this.editandoUsuario ? 'Usuario actualizado.' : 'Usuario creado.',
        );
        this.editarUsuario();
        this.cargarUsuarios();
      },
      error: (error: HttpErrorResponse) => {
        const duplicate = applyDuplicateResourceError(error, this.usuarioForm);
        this.toastr.error(
          duplicate ||
            error.error?.message ||
            error.error?.error ||
            'No se pudo guardar el usuario.',
        );
      },
    });
  }
  alternarUsuario(usuario: UsuarioEmpresa): void {
    if (!usuario.enabled && this.limiteUsuariosAlcanzado) {
      this.toastr.warning(
        'Alcanzaste el límite de usuarios permitido por tu plan.',
      );
      return;
    }
    this.api
      .actualizarUsuario(usuario.id, {
        ...usuario,
        nombre: (usuario.nombre ?? '').trim(),
        apellido: (usuario.apellido ?? '').trim(),
        email: (usuario.email ?? '').trim(),
        password: null,
        enabled: !usuario.enabled,
      })
      .subscribe({
        next: () => this.cargarUsuarios(),
        error: (error) =>
          this.toastr.error(
            error?.error?.error || 'No se pudo actualizar el usuario.',
          ),
      });
  }
  get limiteUsuariosAlcanzado(): boolean {
    const s = this.license.snapshot;
    return Boolean(s && s.maxUsers !== -1 && s.currentUsers >= s.maxUsers);
  }
  get resumenLicenciaUsuarios(): string {
    const s = this.license.snapshot;
    return !s
      ? ''
      : `Usuarios habilitados: ${s.currentUsers} / ${s.maxUsers === -1 ? 'Ilimitados' : s.maxUsers}`;
  }
  eliminarUsuario(usuario: UsuarioEmpresa): void {
    if (!confirm(`¿Eliminar a ${usuario.nombre} ${usuario.apellido}?`)) return;
    this.api.eliminarUsuario(usuario.id).subscribe({
      next: () => this.cargarUsuarios(),
      error: (error) =>
        this.toastr.error(
          error?.error?.error || 'No se pudo eliminar el usuario.',
        ),
    });
  }
}
