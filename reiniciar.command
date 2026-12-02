#!/bin/bash
# Reinicia el sistema y RECREA la base de datos con los datos de ejemplo.
cd "$(dirname "$0")"
R="$(pwd)"
echo "== Sistema Complejo Ledesma · reinicio =="

echo "Deteniendo lo que estaba corriendo…"
for p in 3000 4200; do pids=$(lsof -ti tcp:$p 2>/dev/null); [ -n "$pids" ] && kill $pids 2>/dev/null; done
pkill -f "ng serve" 2>/dev/null; pkill -f "nest start" 2>/dev/null
sleep 2

MYSQL="$(command -v mysql || echo /Applications/XAMPP/xamppfiles/bin/mysql)"
if ! "$MYSQL" -u root -e "SELECT 1" >/dev/null 2>&1; then
  echo "MySQL no responde. Abrí XAMPP, iniciá MySQL y volvé a abrir este archivo."
  read -p "Enter para cerrar"; exit 1
fi
echo "Recreando la base 'ledesma'…"
"$MYSQL" -u root < database/01_schema.sql && "$MYSQL" -u root ledesma < database/02_seed.sql || { read -p "Error en la base. Enter para cerrar"; exit 1; }

cd "$R/backend" && npm install --no-audit --no-fund >/dev/null 2>&1
cd "$R/frontend" && npm install --no-audit --no-fund >/dev/null 2>&1

osascript -e "tell application \"Terminal\" to do script \"cd '$R/backend' && npm run start:dev\""
osascript -e "tell application \"Terminal\" to do script \"cd '$R/frontend' && NG_CLI_ANALYTICS=false npm start -- --open\""
echo "Listo. Se abren dos ventanas (backend y frontend)."
