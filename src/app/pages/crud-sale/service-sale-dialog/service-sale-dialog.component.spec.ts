import { MatDialogRef } from '@angular/material/dialog';
import { of } from 'rxjs';
import { ServiceSaleDialogComponent } from './service-sale-dialog.component';
import { ServiceCatalogService } from '../../../services/service-catalog.service';

describe('ServiceSaleDialogComponent', () => {
  let dialogRef: jasmine.SpyObj<MatDialogRef<ServiceSaleDialogComponent>>;
  let services: jasmine.SpyObj<ServiceCatalogService>;
  let component: ServiceSaleDialogComponent;

  beforeEach(() => {
    dialogRef = jasmine.createSpyObj<MatDialogRef<ServiceSaleDialogComponent>>('MatDialogRef', ['close']);
    services = jasmine.createSpyObj<ServiceCatalogService>('ServiceCatalogService', ['list']);
    services.list.and.returnValue(of([]));
    component = new ServiceSaleDialogComponent(dialogRef, services);
  });

  it('inicia un servicio nuevo con IVA EXENTO', () => {
    expect(component.value.tipoIva).toBe('EXENTO');
  });

  it('respeta la alicuota elegida manualmente', () => {
    component.value.tipoIva = 'IVA_21';

    expect(component.value.tipoIva).toBe('IVA_21');
  });

  it('envia EXENTO en el resultado de un servicio valido', () => {
    component.value.descripcion = 'Instalacion';
    component.value.importe = '1950';

    component.confirm();

    expect(dialogRef.close).toHaveBeenCalledWith({
      descripcion: 'Instalacion',
      importe: '1950',
      tipoIva: 'EXENTO',
    });
  });

  it('representa de forma segura objetos, texto y nulo en el autocomplete', () => {
    const delivery: any = { id: 1, name: 'DELIVERY', habitualPrice: 522, tipoIva: 'IVA_21', active: true };
    expect(component.displayService(delivery)).toBe('DELIVERY');
    expect(component.displayService('DELIVERY')).toBe('DELIVERY');
    expect(component.displayService(null)).toBe('');
  });

  it('filtra por nombre sin convertir el objeto seleccionado a texto', () => {
    const delivery: any = { id: 1, name: 'DELIVERY', habitualPrice: 522, tipoIva: 'IVA_21', active: true };
    component.services = [delivery]; component.choose(delivery);
    expect(component.matches).toEqual([delivery]);
    expect(component.query).toBe(delivery);
  });
});
