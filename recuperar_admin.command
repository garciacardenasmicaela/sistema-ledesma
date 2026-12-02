#!/bin/bash
# EMERGENCIA (doble clic): si nadie puede entrar como administrador, crea o desbloquea la cuenta "admin"
# con una clave temporal nueva. Sirve con Docker y con XAMPP. No borra nada.
cd "$(dirname "$0")"
echo "== Recuperar acceso de administración =="
read -r -p "Usuario a recuperar (Enter = admin): " U
U=${U:-admin}

if docker info >/dev/null 2>&1 && docker compose ps --status running backend 2>/dev/null | grep -q backend; then
  echo "(usando Docker)"
  docker compose exec -T backend node dist/scripts/recuperar-admin.js "$U"
else
  echo "(usando XAMPP: el MySQL de XAMPP tiene que estar prendido)"
  cd backend
  if [ ! -f dist/scripts/recuperar-admin.js ]; then echo "Preparando…"; npm run build >/dev/null 2>&1; fi
  node dist/scripts/recuperar-admin.js "$U"
fi
read -r -p "Anotá la clave y apretá Enter para cerrar"
