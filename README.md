# Sistema de gestión · Complejo Deportivo Ledesma

Angular 20 + Angular Material · NestJS 11 · TypeORM · MySQL 8 · JWT

## Arrancar (Mac con XAMPP)
1. Abrí XAMPP → Manage Servers → iniciá **MySQL Database**.
2. Doble clic en **iniciar.command**: instala lo que falte y abre backend y frontend.
3. Entrá a http://localhost:4200

**reiniciar.command** borra y vuelve a crear la base con los datos de ejemplo.

## Usuarios de prueba
| Acceso | Usuario | Clave |
|---|---|---|
| Administración | `admin` | `Ledesma2026!` |
| Administración | `micaela` | `Micaela2026!` |
| Profesor | `28456123` (Diego Ruiz) | `Profe2026!` |
| Usuario | `35123456` (Lucía Fernández) | `Usuario2026!` |
| Portería | `porteria` | `Porteria2026!` |

El resto de las personas y profes de ejemplo tienen la clave `Ledesma-1234` (el sistema les pide cambiarla).
En producción: poné `DATOS_DEMO=0` en `backend/.env` y cambiá `JWT_SECRET` y `ADMIN_CLAVE`.

## Qué incluye
- **Administración:** inicio con alertas, nueva inscripción con precio automático, usuarios, ficha, pagos (comprobantes, talonario, vencimientos), carnets con QR, actividades, profesores y pedidos, calendario semanal, pileta y colonia, colegios con link de carga, alquileres, reportes y tarifas (valor U).
- **Profesor:** mis clases, mis alumnos (agregar por DNI, listado Excel/impreso), pedidos de horario, perfil con foto y carnet.
- **Usuario:** mi carnet con QR, mis pagos (subir comprobante), mis inscripciones, mis datos y clave.
- **Público:** ingreso, verificación del QR (`/c/<token>`), carga de alumnos del colegio (`/colegio/<token>`).

Los archivos subidos (certificados, comprobantes, fotos) se guardan en `backend/uploads`, fuera del sitio público.
La cámara para escanear QR necesita HTTPS (o localhost).

## Tareas automáticas
- **Talonario de actividades**: el 1° de cada mes vuelve solo a "No pagó". Si el servidor estaba apagado ese día, lo hace al arrancar. Nunca se repite en el mismo mes (queda anotado en `config.talonario_mes`).
- **Historial de alquileres**: al terminar el año, las reservas pasan a un PDF descargable (Alquileres → Historial por año).
- **Cierre de temporada** (pileta y colonia): al día siguiente del fin, historial PDF + CSV y baja de las inscripciones. La temporada nueva se abre al cargar sus fechas.
- **Cierre anual** (1 de enero): historiales de pagos, actividades, colegios, pedidos de profes y personas que no siguieron; después se borra ese detalle de la base. Todo en **Historiales**.
- **Limpieza diaria** de archivos subidos que ya no usa ningún registro.
- Cada tarea queda anotada y se ve en **Estado del sistema** (con aviso rojo en el menú si falla o el respaldo es viejo).

## Autogestión del complejo
- **Equipo**: altas/bajas de administradores y portería, claves temporales. Siempre queda un admin activo.
- **Configuración**: espacios (alta, nombre, dejar de usar), teléfono, dirección, horario y el mensaje de WhatsApp.
- **Ayuda**: botón **?** al lado del título de cada pantalla.
- **Emergencia**: `recuperar_admin.command` deja una cuenta admin con clave temporal (Docker o XAMPP).
- Guía para el personal: [MANTENIMIENTO.md](MANTENIMIENTO.md).

## Escáner como app (PWA)
- Desde el celular, entrar a **Escanear carnet** y tocar **Instalar como app** (en iPhone: Compartir → Agregar a inicio).
- Portería y administración guardan en el celular un **padrón de carnets** (se actualiza cada 5 minutos con señal). Si no hay conexión o tarda más de 4 segundos, el carnet se verifica con ese padrón y se avisa en pantalla.
- El padrón se borra del celular al cerrar sesión. Los profes verifican solo en línea.
- Requiere HTTPS (o `localhost`) para la cámara, la instalación y el modo sin conexión.

## Seguridad de la sesión
- El token de sesión viaja en una **cookie httpOnly** (`ledesma_sesion`): ningún script de la página puede leerlo. En el navegador solo se guardan el nombre y el rol para mostrar.
- La cookie es `SameSite=Strict` y solo se envía a `/api`. Todo pedido que modifica datos exige el encabezado `X-Requested-With: ledesma` (protección CSRF).
- **En producción (HTTPS)** agregar `COOKIE_SEGURA=1` al `backend/.env` (o `NODE_ENV=production`) para que la cookie solo viaje cifrada.
- Cerrar sesión borra la cookie en el servidor.

## Tests automáticos
- Doble clic en **`correr_tests.command`** (o `cd backend && npm test`). Usa el test runner que trae Node (`node:test`), sin dependencias extra.
- 84 tests en `backend/test/`: fechas y vencimientos, estado de pago, importes y descuentos, cupos, generador de PDF, límite de intentos, caché, cookie de sesión y CSRF.
- `integracion.spec.ts` se conecta a MySQL y compara, persona por persona, el estado calculado en SQL con el de TypeScript; también controla que ninguna actividad tenga más inscriptos que cupo. Si MySQL está apagado, se saltea.
- Las reglas de negocio puras están en `backend/src/personas/reglas.ts` (cupos y cálculo de vencimiento).

## Respaldos
- Uno **por día** (desde las 3 a. m.; si la compu estaba apagada, apenas arranca el sistema). Se guardan los últimos 30 días y uno por mes durante un año. Incluye la base completa y copia los archivos subidos.
- Pantalla **Gestión → Respaldos**: ver, descargar y hacer uno en el momento.
- Carpeta: `sistema_ledesma/respaldos/`. **Recomendado**: apuntarla a Google Drive o iCloud con `RESPALDOS_DIR=/ruta/a/la/carpeta` en `backend/.env`.
- **Restaurar**: doble clic en `restaurar.command`, elegir la fecha y escribir SI.
- **Probar un respaldo** sin tocar los datos: `probar_respaldo.command` (lo carga en una base aparte y compara tabla por tabla).
