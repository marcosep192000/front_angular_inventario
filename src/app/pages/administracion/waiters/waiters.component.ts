import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { ToastrService } from 'ngx-toastr';
import { AdministracionService } from '../../../services/administracion.service';
import { UsuarioEmpresa, UsuarioEmpresaRequest } from '../../../interfaces/administracion';

const MOZO = 'GASTRONOMY_MOZO';

@Component({
  standalone: true,
  selector: 'app-waiters',
  imports: [CommonModule, ReactiveFormsModule, MatButtonModule, MatIconModule, MatInputModule, MatSlideToggleModule],
  templateUrl: './waiters.component.html',
  styleUrl: './waiters.component.css',
})
export class WaitersComponent implements OnInit {
  mozos: UsuarioEmpresa[] = [];
  selected?: UsuarioEmpresa;
  loading = false;
  saving = false;
  form = this.fb.nonNullable.group({
    nombre: ['', Validators.required], apellido: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]], password: [''], pais: [''], enabled: [true], pin: [''],
  });

  constructor(private readonly fb: FormBuilder, private readonly admin: AdministracionService, private readonly toast: ToastrService) {}
  ngOnInit(): void { this.load(); }

  load(): void { this.loading = true; this.admin.listarMozos().subscribe({
    next: users => { this.mozos = users; this.loading = false; },
    error: () => { this.loading = false; this.toast.error('No se pudieron cargar los mozos.'); },
  }); }
  newWaiter(): void { this.selected = undefined; this.form.reset({ nombre:'', apellido:'', email:'', password:'', pais:'', enabled:true, pin:'' }); }
  edit(user: UsuarioEmpresa): void { this.selected = user; this.form.reset({ nombre:user.nombre ?? '', apellido:user.apellido ?? '', email:user.email ?? '', password:'', pais:user.pais ?? '', enabled:user.enabled, pin:'' }); }
  save(): void {
    if (this.form.invalid || this.saving) { this.form.markAllAsTouched(); return; }
    const value = this.form.getRawValue();
    if (!this.selected && !value.password) { this.form.controls.password.setErrors({required:true}); return; }
    const request: UsuarioEmpresaRequest = { nombre:value.nombre, apellido:value.apellido, email:value.email, password:value.password || null, pais:value.pais || undefined, role:'VENDEDOR', enabled:value.enabled, permissions:[MOZO] };
    this.saving = true;
    const operation = this.selected ? this.admin.actualizarMozo(this.selected.id, request) : this.admin.crearMozo(request);
    operation.subscribe({ next: user => { const pin = value.pin; this.form.controls.pin.setValue(''); if (pin) this.setPin(user, pin); else { this.toast.success('Mozo guardado.'); this.newWaiter(); this.load(); } }, error: () => { this.saving=false; this.toast.error('No se pudo guardar el mozo.'); } });
  }
  setPin(user: UsuarioEmpresa, pin: string): void {
    if (!/^\d{4,6}$/.test(pin)) { this.saving=false; this.form.controls.pin.setErrors({pattern:true}); return; }
    this.admin.configurarPinMozoAdministrado(user.id, pin, true).subscribe({ next: () => { this.saving=false; this.toast.success('PIN configurado y acceso móvil habilitado.'); this.newWaiter(); this.load(); }, error: () => { this.saving=false; this.toast.error('No se pudo configurar el PIN.'); this.load(); } });
  }
  disablePin(user: UsuarioEmpresa): void { if (!confirm(`¿Deshabilitar el acceso móvil de ${user.nombre}?`)) return; this.admin.configurarPinMozoAdministrado(user.id, null, false).subscribe({next:()=>{this.toast.success('Acceso móvil deshabilitado.');this.load();},error:()=>this.toast.error('No se pudo deshabilitar el PIN.')}); }
  toggle(user: UsuarioEmpresa): void {
    const request: UsuarioEmpresaRequest = {nombre:(user.nombre ?? '').trim(),apellido:(user.apellido ?? '').trim(),email:(user.email ?? '').trim(),pais:user.pais,role:'VENDEDOR',enabled:!user.enabled,permissions:[MOZO]};
    this.admin.actualizarMozo(user.id, request).subscribe({next:()=>{this.toast.success(user.enabled?'Mozo deshabilitado.':'Mozo habilitado.');this.load();},error:()=>this.toast.error('No se pudo actualizar el estado.')});
  }
}
