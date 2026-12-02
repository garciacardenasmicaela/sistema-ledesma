#!/bin/bash
# Apaga los contenedores. Los datos (base, archivos y respaldos) quedan guardados.
cd "$(dirname "$0")"
docker compose down
echo "Sistema apagado. Los datos quedan guardados para la próxima vez."
read -r -t 15 -p "Enter para cerrar"
