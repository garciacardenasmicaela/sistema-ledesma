# Auditoría de bugs y escalabilidad — 18/11/2026

## Bugs corregidos

| # | Problema | Solución |
|---|----------|----------|
| 1 | Cada persona, al navegar en su cuenta, hacía que el servidor calculara el listado **completo** de personas (aviso de pago del menú). | Se calcula solo el estado de esa persona (`PersonasService.estadoDe`). |
| 2 | Dos altas simultáneas podían pasarse del cupo de una actividad o de la colonia. | El cupo se controla dentro de la transacción con la fila bloqueada (`pessimistic_write`). Igual al agregar alumnos desde el profe. |
| 3 | Aprobar dos veces el mismo comprobante (doble clic o dos admins) registraba dos pagos. | Comprobante bloqueado en la transacción; el rechazo es una actualización condicional. |
| 4 | Dos pagos a la vez calculaban el vencimiento desde la misma fecha. | La inscripción se bloquea mientras se registra el pago. |
| 5 | Aprobar dos veces un pedido de profe creaba dos clases. | Se marca como aprobado solo si sigue pendiente (actualización condicional). |
| 6 | Dos reservas simultáneas del mismo espacio y horario se podían superponer. | Se bloquea el espacio durante la reserva. |
| 7 | Un colegio podía enviar la carga dos veces a la vez, o repetir un DNI en la lista. | Envío condicional y control de DNI repetidos. |
| 8 | Se podían subir archivos con extensión `.html`/`.js` (si el navegador decía que eran imagen). | La extensión sale del tipo de archivo, con lista blanca; descargas con `nosniff`. |
| 9 | Si un pedido con archivo fallaba, el archivo quedaba huérfano en el disco. | Interceptor global que borra lo subido cuando hay error. |
| 10 | Errores de MySQL (DNI duplicado, dato inexistente…) llegaban como error 500 sin explicación. | Filtro global que los traduce a mensajes claros (409, 400…). Los errores internos no muestran detalles. |
| 11 | El login no tenía límite de intentos (fuerza bruta). | 8 intentos fallidos cada 15 min por IP + usuario → 429. |
| 12 | Una cuenta dada de baja seguía funcionando hasta que vencía su sesión (8 h). | Cada pedido controla que la cuenta siga activa (con caché de 60 s). |
| 13 | Clave temporal de 4 dígitos (9.000 combinaciones). | 6 dígitos (900.000). |
| 14 | Se podía subir un comprobante tras otro sin esperar revisión. | Uno pendiente por inscripción. |
| 15 | Fecha de nacimiento futura, importes enormes, estados inválidos en filtros. | Validaciones nuevas en los DTO. |
| 16 | El login buscaba con `LOWER(usuario)` y no usaba el índice. | Búsqueda directa (la intercalación ya ignora mayúsculas). |

## Escalabilidad

- **Listado de personas paginado en el servidor**: filtro, conteo y paginado en SQL. El estado de pago se calcula dentro de la base (CTE `ie`/`pe` en `personas/consulta.ts`) y coincide 100 % con el cálculo en TypeScript (verificado con los 141 registros de prueba).
- **Inicio y Reportes con conteos en SQL**: ya no cargan a todas las personas en memoria.
- **17 índices nuevos** para las consultas frecuentes; el backend los crea solo al arrancar si faltan (`entidades/indices.ts`).
- **Caché de precios** (30 s, se limpia al editar tarifas).
- **Historiales acotados**: alquileres desde hace 60 días; comprobantes revisados, los últimos 300.
- Pool de 20 conexiones a MySQL, aviso en el log de consultas de más de 1 s, cierre ordenado de conexiones.
- Cabeceras de seguridad y límite de 1 MB para los cuerpos JSON.
- Frontend: la búsqueda espera 300 ms entre teclas y cancela la consulta anterior (`switchMap`), sin respuestas fuera de orden.

## Segunda auditoría de escalabilidad — 18/11/2026

| # | Qué se iba a romper al crecer | Solución |
|---|---|---|
| 1 | **Pagos** traía todas las inscripciones activas y dibujaba miles de filas: la pantalla se colgaba. | Cada pestaña se pide paginada al servidor (`GET /api/pagos?tab=…`), con búsqueda y filtros en SQL. Los contadores de las pestañas salen de una consulta agrupada (`/api/pagos/resumen`). |
| 2 | **Carnets** traía a todos los habilitados de una vez. | Paginado en el servidor (50/100/200) con búsqueda. La selección para imprimir se mantiene al cambiar de página. Tope de 200 carnets por impresión. |
| 3 | **CSV de usuarios** se armaba en el navegador con el listado completo. | Lo genera el servidor de a 500 personas y lo envía por partes (`/api/personas/exportar.csv`): la memoria no crece con la cantidad. |
| 4 | El listado de **Usuarios** calculaba el estado de todas las inscripciones en cada página, aunque no se filtrara por estado. | El cálculo de estados solo se hace cuando se filtra por estado o habilitados. |
| 5 | **Inicio y Reportes** recalculaban todo en cada visita. | Conteos guardados 15 segundos en memoria. |
| 6 | Respuestas JSON grandes sin comprimir. | Compresión gzip automática (listado de 200 personas: ~85 % menos). |
| 7 | Sin límite de pedidos: un script podía saturar la API o llenar el disco con el formulario público de colegios. | Límite por IP: 600 pedidos/min en general, 120/min para verificar QR y 15 envíos/hora al formulario público. |
| 8 | Todos los archivos subidos en una misma carpeta (con cientos de miles, el disco se vuelve lento). | Una subcarpeta por mes (`comprobantes/2026-11/…`). Los archivos viejos siguen funcionando. |
| 9 | Historial de pedidos de profes sin tope. | Todos los pendientes y los últimos 200 respondidos. |

Tests nuevos: compresión gzip y límite de pedidos por IP (89 tests en total).

## Tercera auditoría (bugs) — 18/11/2026

| # | Bug | Arreglo |
|---|---|---|
| 1 | La verificación de la sesión al abrir la app **nunca se ejecutaba**: el servicio de sesión pedía `/auth/yo` dentro de su propio constructor, el interceptor necesitaba ese mismo servicio (dependencia circular) y el error se perdía en silencio. | El pedido se hace un instante después de construir el servicio. Verificado: ahora se llama y responde 200. |
| 2 | Guardar la ficha de una persona (o de un profe) **sin cambiar nada** daba error 500. | Si no llegan campos, no se hace el UPDATE. Test de punta a punta agregado. |
| 3 | En Docker no se veían **el escudo ni la foto** (403): Docker copiaba los permisos de la compu y Nginx no podía leer esos archivos. | Los archivos se copian a la imagen legibles para Nginx (`COPY --chmod`). |
| 4 | En Docker los **acentos salían rotos** ("olÃ­mpica"): MySQL 8 leía los scripts SQL sin saber que están en UTF-8. | `SET NAMES utf8mb4` al principio de los scripts. |
| 5 | En Docker el `manifest` de la app instalable salía con un tipo genérico (el celular no ofrecía instalarla). | Tipo `application/manifest+json` en Nginx. |
| 6 | El armado de la imagen del backend tardaba 16 s de más cambiando permisos. | Permisos asignados al copiar (`COPY --chown`). |

Tests: 99 en total (10 nuevos **de punta a punta** contra la API real: cookie de sesión, CSRF, paginado, contadores de Pagos, CSV, errores y cierre de sesión). Resultado en la Mac: **99 pasan, 0 fallan**. La versión Docker también se verificó entera (login, estados, Pagos, CSV, archivo anual, gzip).

## Pendiente para una próxima etapa

- El límite de intentos y las cachés viven en memoria: alcanza para un servidor. Con varios servidores se pasan a Redis.
- Los archivos se guardan en el disco del servidor; con varios servidores conviene un almacenamiento compartido (S3 o similar).


## Cuarta revisión: funcionar años sin el desarrollador
- **Datos que crecían para siempre** → cierres por temporada y por año con historial PDF + CSV y borrado del detalle (en transacción; si falla, se borra el archivo generado y se reintenta en 6 h). Archivos huérfanos se limpian a diario (con 2 días de gracia).
- **Dependencia de la desarrolladora** → equipo, espacios, datos y mensajes editables desde la app; recuperación de admin por doble clic.
- **Fallas silenciosas** → registro de cada tarea automática, últimos errores del servidor y panel de estado con aviso en el menú.
- **Disco** → logs de Docker limitados a 30 MB por contenedor; respaldos rotan solos.
- Tests nuevos: cálculo de años a cerrar, fin de temporada, CSV y PDF de historiales.
