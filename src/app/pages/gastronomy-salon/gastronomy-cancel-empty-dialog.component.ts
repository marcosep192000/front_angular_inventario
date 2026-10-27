import { Component, Inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatInputModule } from '@angular/material/input';
import { MatIconModule } from '@angular/material/icon';
@Component({selector:'app-gastronomy-cancel-empty-dialog',standalone:true,imports:[FormsModule,MatDialogModule,MatButtonModule,MatInputModule,MatIconModule],templateUrl:'./gastronomy-cancel-empty-dialog.component.html',styleUrl:'./gastronomy-cancel-empty-dialog.component.css'})
export class GastronomyCancelEmptyDialogComponent { reason=''; constructor(@Inject(MAT_DIALOG_DATA) readonly data:{orderId:number;tableName:string|null},private readonly ref:MatDialogRef<GastronomyCancelEmptyDialogComponent>){} confirm(){const reason=this.reason.trim();if(reason)this.ref.close(reason);} close(){this.ref.close();} }
