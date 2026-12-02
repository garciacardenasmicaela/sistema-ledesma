# Mantenimiento del sistema (para el personal del complejo)

El sistema se cuida solo. Esto es lo único que hace falta hacer, y cuándo.

## Lo que el sistema hace solo

| Cuándo | Qué hace |
|---|---|
| Todos los días (madrugada) | Respaldo de la base y de los archivos. Guarda 30 días + 1 por mes. |
| Todos los días | Borra fotos y archivos que ya no usa ningún registro. |
| El 1 de cada mes | El talonario vuelve a "No pagó" para el mes nuevo. |
| Al día siguiente del fin de la temporada de pileta / colonia | Guarda el historial (PDF + Excel) con los inscriptos y lo que pagaron, y da de baja esas inscripciones. |
| El 1 de enero | Guarda los historiales del año (pagos, actividades, colegios, pedidos de profes, alquileres, personas que no siguieron) y borra ese detalle de la base para que siga rápida. |
| Si la compu estuvo apagada | Apenas se prende, se pone al día con todo lo anterior. |

Todos los historiales quedan en **Gestión → Historiales**.

## Lo que hace el personal

**Cada semana (1 minuto):** entrar a **Sistema → Estado del sistema**. Si está en verde, listo. Si hay algo en rojo, el texto dice qué hacer. El menú muestra un número rojo cuando hay un problema.

**Antes de cada verano:** en **Pileta y colonia**, cargar las fechas de inicio y fin de la temporada nueva (y el cupo de colonia). Con eso se abre sola.

**Cuando cambian los precios:** **Tarifas** → cambiar el valor de la U o las unidades.

**Cuando entra o se va alguien del equipo:** **Sistema → Equipo** → crear la cuenta o darla de baja.

**Cada enero (recomendado):** bajar los PDF del año anterior desde **Historiales** y guardarlos en una carpeta de Google Drive.

## Si algo falla

- **Nadie puede entrar como administrador:** doble clic en `recuperar_admin.command` (en la carpeta del sistema). Da una clave temporal.
- **El sistema no abre:** reiniciar la compu. Con Docker arranca solo (Docker Desktop → Settings → General → *Start Docker Desktop when you sign in* tildado). Si no, doble clic en `docker_iniciar.command`.
- **Se rompió la compu:** en otra compu, instalar Docker, copiar esta carpeta y usar `restaurar.command` con el último respaldo (por eso la carpeta de respaldos conviene que esté en Google Drive / iCloud).

## Que arranque solo al prender la compu

- **Docker (recomendado):** Docker Desktop → Settings → General → *Start Docker Desktop when you sign in*. Los contenedores tienen `restart: unless-stopped`, así que vuelven solos.
- **Linux (servidor):** `sudo systemctl enable docker` y listo.
- **XAMPP:** tildar *Start MySQL at launch* en XAMPP y dejar el backend en "Ítems de inicio" de la Mac (`backend/`, `npm run start:prod`). Es más frágil: para años sin intervención, usar Docker.
