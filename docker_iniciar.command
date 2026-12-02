#!/bin/bash
# Levanta TODO el sistema con Docker (doble clic). Primera vez: tarda unos minutos (descarga y compila).
cd "$(dirname "$0")"
echo "== Sistema Complejo Ledesma · Docker =="

# 1) ¿Docker está abierto?
if ! docker info >/dev/null 2>&1; then
  echo "Abriendo Docker Desktop…"
  open -a Docker
  for i in $(seq 1 60); do docker info >/dev/null 2>&1 && break; sleep 2; done
  if ! docker info >/dev/null 2>&1; then echo "Docker no arrancó. Abrilo a mano y volvé a intentar."; read -r -p "Enter para cerrar"; exit 1; fi
fi

# 2) Primera vez: crea el .env con claves al azar
if [ ! -f .env ]; then
  cp .env.docker.ejemplo .env
  sed -i '' "s/^DB_PASS=.*/DB_PASS=$(openssl rand -hex 12)/" .env
  sed -i '' "s/^JWT_SECRET=.*/JWT_SECRET=$(openssl rand -hex 32)/" .env
  echo "Se creó el archivo .env con claves nuevas."
fi

# Pedido de base nueva (por ejemplo, tras un arreglo en los scripts SQL): se borra SOLO la base de Docker de prueba
if [ -f .sync/reset_docker ]; then
  echo "Recreando la base de datos de Docker…"
  docker compose down -v
  rm -f .sync/reset_docker
fi

# 3) Construye las imágenes y levanta los 3 contenedores en segundo plano
echo "Construyendo y levantando (mysql, backend, frontend)…"
if ! docker compose up -d --build; then echo "Hubo un error. Revisá el mensaje de arriba."; read -r -p "Enter para cerrar"; exit 1; fi

# 4) Espera a que la página responda y la abre
echo "Esperando a que el sistema esté listo…"
for i in $(seq 1 90); do curl -fs http://localhost:8080/api/carnets/verificar/x >/dev/null 2>&1 && break; sleep 2; done
docker compose ps
# guarda los últimos mensajes del backend (sirve para diagnosticar si algo falla)
mkdir -p .sync && docker compose logs --no-color --tail=400 backend > .sync/docker_backend.log 2>&1
open http://localhost:8080
echo
echo "Listo: http://localhost:8080   (para apagar: docker_detener.command)"
read -r -t 30 -p "Enter para cerrar"
