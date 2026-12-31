export interface TelegramNotificationConfiguration {
  habilitado: boolean;
  tokenConfigurado: boolean;
  chatId: string | null;
  enviarCierreCaja: boolean;
  enviarCierreTurno: boolean;
  enviarBajoStock: boolean;
  frecuenciaBajoStockMinutos: number;
}

export interface TelegramNotificationConfigurationRequest {
  habilitado: boolean;
  token?: string;
  chatId: string | null;
  enviarCierreCaja: boolean;
  enviarCierreTurno: boolean;
  enviarBajoStock: boolean;
  frecuenciaBajoStockMinutos: number;
}
