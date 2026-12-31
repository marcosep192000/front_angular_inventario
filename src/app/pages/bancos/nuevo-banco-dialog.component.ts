import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { ToastrService } from 'ngx-toastr';
import { Banco, BancoService } from '../../services/banco.service';

@Component({selector:'app-nuevo-banco-dialog',standalone:true,imports:[FormsModule,MatButtonModule,MatDialogModule],templateUrl:'./nuevo-banco-dialog.component.html',styleUrl:'./nuevo-banco-dialog.component.css'})
export class NuevoBancoDialogComponent {
  nombre=''; guardando=false;
  constructor(private api:BancoService,private toast:ToastrService,private ref:MatDialogRef<NuevoBancoDialogComponent>){}
  guardar(){const nombre=this.nombre.trim();if(!nombre){this.toast.warning('Ingresá el nombre del banco.');return;}this.guardando=true;this.api.crearBanco(nombre).subscribe({next:(b:Banco)=>{this.toast.success('Banco registrado.');this.ref.close(b);},error:e=>{this.guardando=false;this.toast.error(e.error?.message||e.error?.error||'No se pudo registrar el banco.');}});}
}
