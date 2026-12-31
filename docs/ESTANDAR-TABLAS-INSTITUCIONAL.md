# Estándar institucional de tablas

Referencia: `src/app/pages/crud-product/list-product/list-product.component.html` y su CSS. La tabla de Productos no se modifica en esta etapa. La captura suministrada muestra el paginador en inglés: el español es un requisito para futuras adaptaciones, no una característica ya verificada de esa pantalla.

## Uso del estándar compartido

La hoja `src/styles/institutional-table.css` está incluida por Angular y solo actúa en elementos marcados explícitamente. No cambia tablas existentes automáticamente.

- Aplicar `ip-table-panel` al contenedor, `ip-table-summary` al resumen y `ip-table-count` al contador.
- Usar `ip-table-scroll` alrededor de `<table class="ip-table">`; agregar un ancho mínimo adecuado al contenido cuando sea necesario. Admite tablas HTML y Angular Material.
- Usar `ip-table-amount` para importes, `ip-table-actions` para agrupar botones y `ip-table-edit`, `ip-table-delete` o `ip-table-configure` para las acciones correspondientes.
- Usar `ip-table-status` con `ip-table-status--ok`, `--warning` o `--error` (nombre completo `ip-table-status--warning`, etc.), y `ip-table-empty` para estados sin resultados.
- Mantener `matTooltip` y `aria-label` descriptivos, y estados de carga/error identificables. El CSS no implementa paginación, traducción, moneda ni lógica: usar `MatPaginatorIntl` en español y el locale `es-AR` ya registrado, sin alterar las reglas de negocio.
- Verificar accesibilidad, modo oscuro, estados, acciones, permisos y resolución móvil en cada adopción. La hoja opt-in no sustituye esa validación.

## RETAIL_UI_STANDARD_006 ? seguimiento de implementaci?n

La b?squeda de etiquetas de apertura table y mat-table en HTML y TypeScript de src, incluidas las plantillas inline y los atributos multil?nea, dio 62 coincidencias. Hay 58 tablas con ip-table (54 externas y 4 inline), una referencia y tres salidas de impresi?n. Los 19 paginadores Material de las tablas adaptadas llevan ip-table-paginator. La revisi?n visual de Marcos queda pendiente. Estado visual NO VERIFICADO.

### Incorporadas en 006 (9)

- Historial de actividad (2). Eventos y comparaci?n de los campos modificados.
- Productos (2). B?squeda por proveedor y borrador de variantes en inventario.
- Dashboard (2). Bajo stock por proveedor y resumen de bajo stock de inicio.
- Proveedores (2). Devoluciones y productos en ver-detalle-factura.
- Compras (1). Recepci?n de ?rdenes en purchase-order-receive-dialog.component.ts, con edici?n de cantidades.

### Adopciones anteriores conservadas (49)

- Reportes (9). Ocho tablas de supplier-reports y reporte-detalle inline.
- Listas de precios (5). Listado, tres tablas de detalle e importaci?n Excel.
- Administraci?n y bancos (7). Respaldos y las seis tablas de bancos.
- Pedidos cloud y ?rdenes de compra (4). Pedidos, listado, formulario y detalle de orden.
- Caja (8). Arqueo, cierre, dos tablas de ingresos, ingresos por factura, ventas e historial y ventas de turno inline.
- Cat?logos (6). Categor?as, clientes, proveedores, variantes de producto y dos tablas de importaci?n del proveedor.
- Operaciones (9). Nueva venta, pagos de cuenta corriente de cliente, facturas, cuenta y cheques de proveedor, reporte de cheques, ingreso, impuestos y detalle de factura.
- Componente compartido tabla-generic (1).

Se mantienen los encabezados fijos, la densidad de venta, los colores de alertas, los controles de edici?n y las vistas m?viles por tarjetas donde corresponden. Las clases compartidas no cambian formatos, traducciones ni eventos.

### Excepciones justificadas

- list-product.component.html conserva la referencia local de Productos hasta verificar equivalencia visual.
- cloud-orders.component.ts genera el pedido para impresi?n, new-sale.component.ts genera los ?tems del comprobante y reporte-cheques-proveedor.component.ts genera el reporte imprimible. Los tres usan documentos separados con estilos de impresi?n propios.
- No se encontraron estructuras adicionales de maquetaci?n exclusiva ni tablas de datos pendientes de clase.
