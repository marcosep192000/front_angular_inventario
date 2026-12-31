# Inventario Pixels — Frontend

## Reglas permanentes

- Trabajar en modo austero: realizar cambios mínimos, focalizados y justificados.
- Inspeccionar el código y la documentación disponible antes de modificar; no inventar funcionalidades ni rediseñar la arquitectura.
- Priorizar la estabilidad y la finalización comercial de Inventario Pixels, respetando las decisiones y documentación existentes.
- Preservar todo cambio preexistente de Git. No cambiar de rama ni ejecutar `commit`, `reset`, `clean`, `restore` o `push` sin autorización explícita.
- No modificar bases de datos, ejecutar migraciones, emitir facturación real ni desplegar sin autorización específica.
- No intervenir otros proyectos ni modificar simultáneamente los mismos archivos desde dos sesiones de Codex.
- Verificar los cambios realizados y comunicar resultados comprobados; no declarar éxito sin evidencia.
- No repetir preguntas ya resueltas por la documentación disponible.

## Frontend

## ESTÁNDAR VISUAL INSTITUCIONAL DE INVENTARIO PIXELS

La tabla del listado de Productos es la referencia visual institucional. Toda tabla nueva y toda tabla existente que se modifique deben respetar este estándar. Reutilizar los colores, variables CSS, tipografía, tamaños, espaciados y componentes reales de Productos; no inventar paletas ni introducir diseños diferentes sin autorización. Mantener Angular Material y la arquitectura existente. Reutilizar estilos compartidos antes de duplicar CSS.

### ESTÁNDAR DE TABLAS

La presencia de ip-table no garantiza cumplimiento visual. Una tabla se considera visualmente aprobada únicamente cuando reproduce los elementos del estándar institucional y supera la revisión en navegador.

Toda tabla de datos nueva o modificada, incluso en plantillas inline, debe usar `ip-table` y reutilizar los estilos de `src/styles/institutional-table.css`. Evitar duplicarlos en los componentes. Documentar las excepciones justificadas.

- Contenedor blanco con bordes redondeados y encabezado superior con cantidad de registros y datos relevantes.
- Encabezados de columnas con fondo institucional, tipografía consistente y títulos claramente diferenciados.
- Filas compactas con separación sutil y efecto hover uniforme.
- Importes alineados y formato monetario argentino.
- Estados mediante indicadores visuales consistentes.
- Acciones agrupadas con botones de iconos: edición violeta institucional, eliminación roja y acciones operativas con sus colores existentes. Incorporar tooltips descriptivos y nombres accesibles.
- Paginador uniforme en español; contemplar estados de carga, tabla vacía y errores consistentes.
- Diseño adaptable a diferentes resoluciones, con accesibilidad y permisos existentes preservados.

La hoja `src/styles/institutional-table.css` es de adopción explícita: consultar `docs/ESTANDAR-TABLAS-INSTITUCIONAL.md` antes de aplicarla. El listado de Productos se conserva como referencia hasta una extracción que demuestre equivalencia visual.

## DIÁLOGOS ANGULAR MATERIAL | REGLA OBLIGATORIA

Antes de crear, modificar o corregir cualquier MatDialog:

1. Revisar primero los diálogos existentes que funcionan correctamente en Inventario Pixels.
2. Reutilizar sus patrones de estructura HTML, CSS y configuración de MatDialog.
3. Priorizar los componentes estándar `mat-dialog-content` y `mat-dialog-actions` cuando corresponda.
4. Evitar contenedores de scroll duplicados, alturas forzadas, anchos internos innecesarios y pies que oculten contenido.
5. Aprovechar correctamente el ancho disponible del diálogo, respetando márgenes uniformes y diseño responsive.
6. Comprobar encabezado, contenido, scroll, última tarjeta y botón Cerrar.
7. Ante errores visuales, inspeccionar primero la estructura completa y las reglas existentes. No aplicar parches sucesivos de CSS por suposición.
8. No modificar estilos globales si el problema puede resolverse localmente.
9. No considerar solucionado un problema visual únicamente porque Angular compila.
10. Si no existe verificación en navegador, informar expresamente NO VERIFICADO.

**Principio obligatorio: reutilizar primero lo que ya funciona. Corregir la causa, no acumular parches.**

## Estándar visual de MatDialog

- Usar como referencia obligatoria el diálogo “Ventas facturadas” del módulo Caja: encabezado lila, títulos en blanco, cierre superior derecho, contenido blanco y pie de acciones consistente.
- Adaptar cada diálogo al viewport sin desbordamiento horizontal; permitir scroll vertical interno cuando corresponda.
- Reutilizar el patrón y sus valores existentes, sin reglas globales agresivas ni cambios de lógica funcional.

- Respetar Angular 17.3, sus servicios, rutas, componentes y diseños existentes.
- Verificar compatibilidad con los contratos reales del backend antes de modificar llamadas, modelos o flujos.
- Evitar cambios visuales no solicitados y no introducir dependencias, arquitecturas o componentes duplicados sin evidencia.
- No editar artefactos generados como solución permanente ni alterar configuraciones de despliegue sin autorización explícita.
