import { Routes } from '@angular/router';
import { ListCategoryComponent } from './pages/crud-category/list-category/list-category.component';
import { ListProductComponent } from './pages/crud-product/list-product/list-product.component';
import { ListClientComponent } from './pages/crud-client/list-client/list-client.component';
import { NewSaleComponent } from './pages/crud-sale/new-sale/new-sale.component';
import { LoginComponent } from './pages/login/login.component';
import { RegistroComponent } from './pages/registro/registro.component';
import { NavigationComponent } from './shared/dasboard/navigation/navigation.component';
import { authGuard, permissionGuard } from './auth/guard/auth.guard';
import { CashClosingComponent } from './pages/crud-cash-closing/cash-closing/cash-closing.component';
import { ListSupplierComponent } from './pages/crud-supplier/form-supplier/list-supplier/list-supplier.component';
import { InicioComponent } from './shared/dasboard/dashboard/inicio/inicio.component';
import { BajoStockComponent } from './shared/dasboard/dashboard/inicio/bajo-stock/bajo-stock.component';
import { AdministracionComponent } from './pages/administracion/administracion.component';
import { PermisosComponent } from './pages/administracion/permisos/permisos.component';
import { EmpleadosComponent } from './pages/empleados/empleados.component';
import { ReportesComponent } from './modules/reportes/reportes.component';
import { ReporteDetalleComponent } from './modules/reportes/reporte-detalle.component';
import { PurchaseOrderListComponent } from './pages/purchase-orders/purchase-order-list.component';
import { PurchaseOrderFormComponent } from './pages/purchase-orders/purchase-order-form.component';
import { PurchaseOrderDetailComponent } from './pages/purchase-orders/purchase-order-detail.component';
import { LicenseComponent } from './pages/license/license.component';
import { LicenseInfoComponent } from './pages/license/license-info.component';
import { licenseGuard } from './auth/guard/license.guard';
import { ArcaConfigurationComponent } from './pages/administracion/arca-configuration.component';
import { GastronomySalonComponent } from './pages/gastronomy-salon/gastronomy-salon.component';
import { GastronomyKitchenComponent } from './pages/gastronomy-kitchen/gastronomy-kitchen.component';
import { GastronomyWaiterComponent } from './pages/gastronomy-waiter/gastronomy-waiter.component';
import { gastronomyBusinessGuard } from './auth/guard/gastronomy-business.guard';
import { gymBusinessGuard } from './auth/guard/gym-business.guard';
import { waiterGuard } from './auth/guard/waiter.guard';
import { WaiterLoginComponent } from './pages/gastronomy-waiter/waiter-login.component';
import { WaitersComponent } from './pages/administracion/waiters/waiters.component';
import { BancosComponent } from './pages/bancos/bancos.component';
import { ActivityHistoryComponent } from './pages/administracion/activity-history/activity-history.component';
import { CompositePromotionsComponent } from './pages/crud-product/composite-promotions/composite-promotions.component';
import { envasesGuard } from './pages/envases/envases.service';
import { ServiceCatalogComponent } from './pages/crud-service-catalog/service-catalog.component';
import { LogoutGoodbyeComponent } from './pages/logout-goodbye/logout-goodbye.component';

export const routes: Routes = [
  { path: 'mozo/login', component: WaiterLoginComponent },
  { path: 'mozo', component: GastronomyWaiterComponent, canActivate: [waiterGuard] },
  { path: 'login', component: LoginComponent },
  { path: 'logout-goodbye', component: LogoutGoodbyeComponent },
  { path: 'registro', component: RegistroComponent },
  { path: 'activacion', component: LicenseComponent },
  // Agrupar rutas protegidas dentro del dashboa
  {
    path: 'dashboard',
    component: NavigationComponent,
    canActivate: [authGuard, licenseGuard],
    children: [
      { path: '', component: InicioComponent, pathMatch: 'full', canActivate: [permissionGuard], data: { permission: 'DASHBOARD_VER' } },
      { path: 'cash-closing', component: CashClosingComponent, canActivate: [permissionGuard], data: { permission: 'CAJA_VER' } },
      { path: 'bancos', component: BancosComponent, canActivate: [permissionGuard], data: { permission: 'CAJA_VER' } },
      { path: 'category-list', component: ListCategoryComponent, canActivate: [permissionGuard], data: { permission: 'PRODUCTOS_VER' } },
      { path: 'product-list', component: ListProductComponent, canActivate: [permissionGuard], data: { permission: 'PRODUCTOS_VER' } },
      { path: 'composite-promotions', component: CompositePromotionsComponent, canActivate: [permissionGuard], data: { permission: 'PRODUCTOS_VER' } },
      { path: 'envases', canActivate: [envasesGuard], loadComponent: () => import('./pages/envases/envases.component').then(m => m.EnvasesComponent) },
      { path: 'services', component: ServiceCatalogComponent, canActivate: [permissionGuard], data: { permission: 'PRODUCTOS_VER' } },
      { path: 'client-list', component: ListClientComponent, canActivate: [permissionGuard], data: { permission: 'CLIENTES_VER' } },
      { path: 'new-sale', component: NewSaleComponent, canActivate: [permissionGuard], data: { permission: 'VENTAS_CREAR' } },
      { path: 'gastronomy/salon', component: GastronomySalonComponent, canActivate: [permissionGuard], data: { permission: 'VENTAS_VER' } },
      { path: 'gastronomy/kitchen', component: GastronomyKitchenComponent, canActivate: [permissionGuard], data: { permission: 'VENTAS_VER' } },
      { path: 'gym/classes', loadComponent: () => import('./pages/gym-classes/gym-classes.component').then(m => m.GymClassesComponent), canActivate: [gymBusinessGuard] },
      { path: 'gym/reception', loadComponent: () => import('./pages/gym-reception/gym-reception.component').then(m => m.GymReceptionComponent), canActivate: [gymBusinessGuard] },
      { path: 'gym/members/:clientId', loadComponent: () => import('./pages/gym-member/gym-member.component').then(m => m.GymMemberComponent), canActivate: [gymBusinessGuard] },
      { path: 'gym/plans', loadComponent: () => import('./pages/gym-plans/gym-plans.component').then(m => m.GymPlansComponent), canActivate: [gymBusinessGuard] },
      { path: 'gym/expirations', loadComponent: () => import('./pages/gym-expirations/gym-expirations.component').then(m => m.GymExpirationsComponent), canActivate: [gymBusinessGuard] },
      { path: 'cloud-orders', loadComponent: () => import('./pages/cloud-orders/cloud-orders.component').then(m => m.CloudOrdersComponent), canActivate: [permissionGuard], data: { permission: 'PEDIDOS_ONLINE_GESTIONAR' } },
      { path: 'cloud-store', loadComponent: () => import('./pages/cloud-store/cloud-store.component').then(m => m.CloudStoreComponent), canActivate: [permissionGuard], data: { permission: 'TIENDA_ONLINE_CONFIGURAR' } },
      { path: 'supplier-list', component: ListSupplierComponent, canDeactivate: [(component: ListSupplierComponent) => component.factura?.confirmarSalida() ?? true], canActivate: [permissionGuard], data: { permission: 'PROVEEDORES_VER' } },
      { path: 'proveedores/listas-precios', loadComponent: () => import('./modules/supplier-price-lists/supplier-price-lists.component').then(m => m.SupplierPriceListsComponent), canActivate: [permissionGuard], data: { permission: 'PROVEEDORES_LISTAS_PRECIOS_GESTIONAR' } },
      { path: 'proveedores/listas-precios/:id', loadComponent: () => import('./modules/supplier-price-lists/supplier-price-list-detail.component').then(m => m.SupplierPriceListDetailComponent), canActivate: [permissionGuard], data: { permission: 'PROVEEDORES_LISTAS_PRECIOS_GESTIONAR' } },
      { path: 'purchase-orders', component: PurchaseOrderListComponent, canActivate: [permissionGuard], data: { permission: 'COMPRAS_REGISTRAR' } },
      { path: 'purchase-orders/new', component: PurchaseOrderFormComponent, canActivate: [permissionGuard], data: { permission: 'COMPRAS_REGISTRAR' } },
      { path: 'purchase-orders/:id/edit', component: PurchaseOrderFormComponent, canActivate: [permissionGuard], data: { permission: 'COMPRAS_REGISTRAR' } },
      { path: 'purchase-orders/:id', component: PurchaseOrderDetailComponent, canActivate: [permissionGuard], data: { permission: 'COMPRAS_REGISTRAR' } },
      { path:'bajo-stock', component: BajoStockComponent, canActivate: [permissionGuard], data: { permission: 'PRODUCTOS_VER' } },
      { path:'administracion', component: AdministracionComponent, canActivate: [permissionGuard], data: { permission: 'EMPRESA_CONFIGURAR' } }
      ,{ path:'administracion/permisos', component: PermisosComponent, canActivate: [permissionGuard], data: { permission: 'PERMISOS_GESTIONAR' } }
      ,{ path:'administracion/licencia', component: LicenseInfoComponent, canActivate: [permissionGuard], data: { permission: 'EMPRESA_CONFIGURAR' } }
      ,{ path:'administracion/arca', component: ArcaConfigurationComponent, canActivate: [permissionGuard], data: { permission: 'ARCA_CONFIGURAR' } }
      ,{ path:'administracion/historial-actividad', component: ActivityHistoryComponent, canActivate: [permissionGuard], data: { permission: 'AUDITORIA_VER', allowAdmin: true } }
      ,{ path:'administracion/mozos', component: WaitersComponent, canActivate: [permissionGuard, gastronomyBusinessGuard], data: { permission: 'USUARIOS_GESTIONAR', allowAdmin: true } }
      ,{ path:'empleados', component: EmpleadosComponent, canActivate: [permissionGuard], data: { permission: 'EMPLEADOS_GESTIONAR' } }
      ,{ path:'reportes', component: ReportesComponent, canActivate: [permissionGuard], data: { permission: 'REPORTES_VER', allowAdmin: true } }
      ,{ path:'reportes/proveedores', loadComponent: () => import('./modules/reportes/supplier-reports.component').then(m => m.SupplierReportsComponent), canActivate: [permissionGuard], data: { permission: 'REPORTES_VER', allowAdmin: true } }
      ,{ path:'reportes/:area/:reporte', component: ReporteDetalleComponent, canActivate: [permissionGuard], data:{permission:'REPORTES_VER',area:'Reportes',titulo:'Reporte',descripcion:'Consulta de información',endpoint:''} }
    ],
  },
  { path: '**', redirectTo: '/login' },
];
