export interface PuntoCaja {
  id: number;
  nombre: string;
  activo: boolean;
  modalidad?: 'INDIVIDUAL' | 'COMPARTIDA';
  turnosHabilitados?: boolean;
}
