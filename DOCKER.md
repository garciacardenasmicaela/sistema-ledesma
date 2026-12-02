# Docker en el Sistema Complejo Ledesma

## La idea en una frase
Cada parte del sistema corre en un **contenedor**: una "caja" aislada que trae adentro todo lo que necesita (Node, MySQL, Nginx, el código). Con **Docker Compose** se levantan las tres cajas conectadas con un solo comando, en cualquier compu o servidor que tenga Docker, sin instalar nada más.

## La analogía de la vianda
| Concepto | Analogía | En nuestro sistema |
|---|---|---|
| **Dockerfile** | La receta escrita | `backend/Dockerfile` y `frontend/Dockerfile` |
| **Imagen** | La vianda preparada y envasada (lista para servir, siempre igual) | "backend con Node 22 + nuestro código compilado" |
| **Contenedor** | La vianda servida y en uso | El backend corriendo |
| **docker-compose.yml** | El menú: qué viandas se sirven juntas | MySQL + backend + frontend |
| **Volumen** | La heladera: lo que se guarda aunque se tire la vianda | La base de datos, los archivos subidos, los respaldos |

## Cómo está armado

```
            Navegador  ──►  http://localhost:8080
                                   │
                    ┌──────────────▼──────────────┐
                    │  frontend  (Nginx)           │  sirve Angular ya compilado
                    │  /api/… ──► reenvía al backend│
                    └──────────────┬──────────────┘
                                   │  red privada de Docker
                    ┌──────────────▼──────────────┐
                    │  backend  (NestJS, puerto 3000)│  no se ve desde afuera
                    └──────────────┬──────────────┘
                    ┌──────────────▼──────────────┐
                    │  mysql  (MySQL 8)            │  no se ve desde afuera
                    └──────────────────────────────┘
   Volúmenes:  datos_mysql (base) · archivos (comprobantes, fotos) · ./respaldos-docker (respaldos)
```

- Solo el **frontend** abre un puerto hacia afuera (8080). El backend y MySQL quedan en la red interna: más seguro.
- **Nginx** entrega la página y reenvía todo lo que empieza con `/api` al backend. Para el navegador es un solo sitio, por eso la cookie de sesión funciona sin configuración extra.
- Cada imagen se arma en **dos etapas**: una con todas las herramientas para compilar y otra final, liviana, solo con lo necesario para correr.

## Los archivos
| Archivo | Qué hace |
|---|---|
| `backend/Dockerfile` | Instala dependencias, compila TypeScript y arranca `node dist/main`. Corre sin permisos de administrador y Docker revisa cada 30 s que responda. |
| `frontend/Dockerfile` | Compila Angular (`ng build`) y copia el resultado a Nginx. |
| `frontend/nginx.conf` | Sirve la app, reenvía `/api`, comprime, guarda en caché los archivos estáticos y manda a Angular las rutas como `/admin`. |
| `docker-compose.yml` | Une las tres partes: orden de arranque (MySQL primero, con chequeo de salud), variables, volúmenes y puerto. |
| `.env` | Claves (MySQL, sesiones, admin). Se crea solo la primera vez con claves al azar. **No se comparte.** |
| `docker_iniciar.command` / `docker_detener.command` | Doble clic para prender y apagar. |

## Uso
- **Prender**: doble clic en `docker_iniciar.command` (o `docker compose up -d --build`). La primera vez tarda unos minutos porque descarga Node, MySQL y Nginx y compila todo; después es rápido.
- **Abrir**: http://localhost:8080
- **Apagar**: `docker_detener.command` (o `docker compose down`). Los datos quedan.
- **Ver qué está corriendo**: `docker compose ps`  · **Ver los mensajes del backend**: `docker compose logs -f backend`
- **Actualizar después de cambiar código**: volver a correr `docker_iniciar.command` (reconstruye solo lo que cambió).
- **Borrar todo, datos incluidos** (¡cuidado!): `docker compose down -v`

Se puede usar al mismo tiempo que XAMPP: el MySQL de Docker no ocupa el puerto 3306 de la compu.

## Para instalarlo en la Municipalidad
1. Instalar Docker en el servidor (Linux: Docker Engine; es gratis).
2. Copiar la carpeta del sistema.
3. Crear el `.env` con claves propias y `DATOS_DEMO=0`.
4. `docker compose up -d --build`.
5. Publicarlo con HTTPS (por ejemplo, con el proxy que use la Muni) y poner `COOKIE_SEGURA=1`.

## Preguntas típicas del tribunal
- **¿Qué es Docker?** Una herramienta para empaquetar una aplicación con todo lo que necesita en contenedores aislados, que corren igual en cualquier máquina.
- **¿Contenedor vs. máquina virtual?** La máquina virtual simula una compu entera con su propio sistema operativo (pesada). El contenedor comparte el núcleo del sistema y solo aísla la aplicación: arranca en segundos y ocupa mucho menos.
- **¿Qué ventaja le da al proyecto?** Instalación repetible ("en mi compu andaba" deja de existir), un solo comando para levantar todo, mismas versiones en desarrollo y producción, y facilidad para mover el sistema a otro servidor.
- **¿Qué pasa con los datos si se borra un contenedor?** Nada: la base, los archivos y los respaldos están en volúmenes, fuera del contenedor.
- **¿Por qué tres contenedores y no uno?** Cada uno hace una sola cosa y se puede actualizar, reiniciar o escalar por separado.
- **¿Por qué Nginx?** Sirve los archivos de Angular de forma muy eficiente y hace de "puerta de entrada": un solo sitio para la página y la API.
- **¿Es seguro?** La base y la API no se exponen fuera de Docker, el backend corre sin permisos de administrador y las claves están en un `.env` que no se comparte.
