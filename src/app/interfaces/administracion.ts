export type CondicionIvaEmpresa =
  'RESPONSABLE_INSCRIPTO' | 'MONOTRIBUTISTA' | 'EXENTO' | 'CONSUMIDOR_FINAL';
export type BusinessType = 'RETAIL' | 'GASTRONOMY' | 'FITNESS';
export type BusinessSegment =
  | 'GENERAL' | 'CLOTHING' | 'FOOTWEAR' | 'HARDWARE' | 'KIOSK' | 'AUTO_PARTS'
  | 'RESTAURANT' | 'FAST_FOOD' | 'PIZZERIA' | 'BAKERY' | 'CAFE' | 'GYM';
export type RolUsuario = 'ADMIN' | 'VENDEDOR' | 'COMPRADOR';
export interface UsuarioEmpresa {
  id: number;
  nombre: string | null;
  apellido: string | null;
  email: string | null;
  pais?: string;
  role: RolUsuario;
  enabled: boolean;
  empresaId: number;
  fotoUrl?: string | null;
  permissions?: string[];
  waiterPinEnabled?: boolean;
}
export interface UsuarioEmpresaRequest {
  nombre: string;
  apellido: string;
  email: string;
  password?: string | null;
  pais?: string;
  role: RolUsuario;
  enabled: boolean;
  permissions?: string[];
}
export interface Empresa {
  id: number;
  name: string;
  cuit: string;
  address: string;
  localidad?: string;
  provincia?: string;
  codigoPostal?: string;
  phone: string;
  email?: string;
  nombreFantasia?: string;
  ingresosBrutos?: string;
  inicioActividades?: string;
  puntoVenta?: number;
  sitioWeb?: string;
  condicionIva?: CondicionIvaEmpresa;
  businessType?: BusinessType;
  businessSegment?: BusinessSegment;
  logoUrl?: string | null;
  usuarios: UsuarioEmpresa[];
}
export type EmpresaRequest = Omit<Empresa, 'id' | 'usuarios' | 'logoUrl'>;
export interface CompanyResponse {
  id: number;
  name: string;
  logoUrl: string | null;
}
export interface PermisoEmpresa {
  codigo: string;
  nombre: string;
  descripcion?: string;
  grupo: string;
}
export interface PermisoCatalogo { code: string; name: string; module: string; sensitivity: 'MEDIA' | 'ALTA' | 'CRITICA'; profiles: string[]; }
export type PermisosUsuarioResponse = UsuarioEmpresa;
export interface PermisosUsuarioRequest {
  role: RolUsuario;
  permissions: string[];
}
