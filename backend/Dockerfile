# =====================================================================
#  Imagen del BACKEND (NestJS)
#  Es la "receta": parte de Node, copia el código, lo compila y lo arranca.
#  Tiene dos etapas para que la imagen final sea liviana:
#    1) "compilar": instala todo (incluidas las herramientas) y compila TypeScript → JavaScript.
#    2) "final": solo lleva lo necesario para correr (sin herramientas de desarrollo).
# =====================================================================

# ---------- Etapa 1: compilar ----------
# Partimos de una imagen oficial que ya trae Node 22 sobre Linux Alpine (muy chica)
FROM node:22-alpine AS compilar
# Carpeta de trabajo dentro del contenedor
WORKDIR /app
# Primero solo los archivos de dependencias: si no cambian, Docker reutiliza este paso (más rápido)
COPY package.json package-lock.json ./
# Instala exactamente las versiones del package-lock
RUN npm ci
# Después, el código fuente
COPY tsconfig.json tsconfig.build.json nest-cli.json ./
COPY src ./src
# Compila: genera la carpeta dist/ con el JavaScript
RUN npm run build
# Deja solo las dependencias de producción (saca TypeScript, la CLI de Nest, etc.)
RUN npm prune --omit=dev

# ---------- Etapa 2: imagen final ----------
FROM node:22-alpine
WORKDIR /app
# Hora de Argentina para los logs (las fechas del sistema ya usan la zona de Tucumán)
ENV TZ=America/Argentina/Tucuman NODE_ENV=production
RUN apk add --no-cache tzdata
# Trae de la etapa 1 solo lo compilado y las dependencias de producción
# --chown: los archivos ya quedan del usuario "node" (antes un chown aparte tardaba 16 s)
COPY --from=compilar --chown=node:node /app/node_modules ./node_modules
COPY --from=compilar --chown=node:node /app/dist ./dist
COPY --chown=node:node package.json ./
# Carpetas donde se guardan los archivos subidos y los respaldos (se montan como volúmenes)
RUN mkdir -p uploads respaldos && chown node:node /app uploads respaldos
# Por seguridad no corre como administrador del contenedor
USER node
# Puerto en el que escucha la API (solo dentro de la red de Docker)
EXPOSE 3000
# Docker revisa cada 30 s que la API responda; si no, la marca como "unhealthy"
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/api/carnets/verificar/x >/dev/null || exit 1
# Comando que arranca el sistema
CMD ["node", "dist/main"]
