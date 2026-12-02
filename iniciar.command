#!/bin/bash
# Arranca todo el sistema del Complejo Ledesma (doble clic)
cd "$(dirname "$0")"
R="$(pwd)"
echo "== Sistema Complejo Ledesma =="

command -v node >/dev/null || { echo "Falta Node.js: instalalo desde nodejs.org"; read -p "Enter para cerrar"; exit 1; }

# --- Base de datos (XAMPP) ---
MYSQL="$(command -v mysql || echo /Applications/XAMPP/xamppfiles/bin/mysql)"
if [ -x "$MYSQL" ]; then
  if ! "$MYSQL" -u root -e "SELECT 1" >/dev/null 2>&1; then
    echo "MySQL no responde. Abrí XAMPP, iniciá MySQL y volvé a abrir este archivo."
    read -p "Enter para cerrar"; exit 1
  fi
  if "$MYSQL" -u root -e "USE ledesma; SELECT 1 FROM cuentas LIMIT 1" >/dev/null 2>&1; then
    echo "Base 'ledesma' ya existe."
  else
    echo "Creando base 'ledesma'..."
    "$MYSQL" -u root < database/01_schema.sql && "$MYSQL" -u root ledesma < database/02_seed.sql || { read -p "Error en la base. Enter para cerrar"; exit 1; }
  fi
else
  echo "No encontré MySQL. Importá los .sql de 'database' en phpMyAdmin."
fi

# --- Backend ---
cd "$R/backend"
[ -f .env ] || cp .env.example .env
[ -d node_modules ] || npm install || { read -p "Error instalando backend. Enter para cerrar"; exit 1; }

# --- Frontend ---
cd "$R/frontend"
[ -d node_modules ] || npm install || { read -p "Error instalando frontend. Enter para cerrar"; exit 1; }

osascript -e "tell application \"Terminal\" to do script \"cd '$R/backend' && npm run start:dev\""
osascript -e "tell application \"Terminal\" to do script \"cd '$R/frontend' && NG_CLI_ANALYTICS=false npm start -- --open\""
echo "Listo: se abren dos ventanas (backend y frontend). Usuario admin / Ledesma2026!"
