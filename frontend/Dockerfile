# =====================================================================
#  Imagen del FRONTEND (Angular)
#  1) "compilar": con Node, Angular arma la versión optimizada (HTML + JS + CSS).
#  2) "final": esos archivos se sirven con Nginx, un servidor web muy liviano.
#     Nginx además le pasa al backend todo lo que empieza con /api.
# =====================================================================

# ---------- Etapa 1: compilar Angular ----------
FROM node:22-alpine AS compilar
WORKDIR /app
COPY package.json package-lock.json ./
# NG_CLI_ANALYTICS=false: que Angular no pregunte nada durante la compilación
ENV NG_CLI_ANALYTICS=false
RUN npm ci
COPY angular.json tsconfig.json tsconfig.app.json ./
COPY src ./src
COPY public ./public
# Compilación de producción: queda en dist/ledesma/browser
RUN npx ng build --configuration production

# ---------- Etapa 2: servir con Nginx ----------
FROM nginx:1.27-alpine
# Nuestra configuración de Nginx (ver nginx.conf)
COPY nginx.conf /etc/nginx/conf.d/default.conf
# Los archivos compilados de Angular
# --chmod: todos los archivos quedan legibles para Nginx, sin importar los permisos que tenían en la compu
# (sin esto, un archivo con permisos solo para su dueño da "403 Forbidden", como pasó con el escudo y la foto)
COPY --from=compilar --chmod=755 /app/dist/ledesma/browser /usr/share/nginx/html
EXPOSE 80
