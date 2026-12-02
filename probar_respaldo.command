#!/bin/bash
# Prueba que el último respaldo se puede restaurar: lo carga en una base aparte (ledesma_prueba),
# compara la cantidad de filas de cada tabla con la base real y la borra. No toca tus datos.
cd "$(dirname "$0")"
R="$(pwd)"
MYSQL="$(command -v mysql || echo /Applications/XAMPP/xamppfiles/bin/mysql)"
DIR="$(grep -E '^RESPALDOS_DIR=' backend/.env 2>/dev/null | cut -d= -f2-)"
DIR="${DIR:-$R/respaldos}"
F="$(ls -1t "$DIR"/ledesma-*.sql.gz 2>/dev/null | head -1)"
SALIDA="$R/.sync/prueba_respaldo.txt"
mkdir -p "$R/.sync"
{
  echo "== Prueba de respaldo =="
  if [ -z "$F" ]; then echo "RESULTADO: no hay respaldos"; exit 1; fi
  echo "Archivo: $(basename "$F")"
  "$MYSQL" -u root -e "DROP DATABASE IF EXISTS ledesma_prueba; CREATE DATABASE ledesma_prueba CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci" || exit 1
  gunzip -c "$F" | "$MYSQL" -u root ledesma_prueba || { echo "RESULTADO: ERROR al restaurar"; exit 1; }
  DIF=0
  for T in $("$MYSQL" -u root -N -e "SHOW TABLES" ledesma_prueba); do
    A=$("$MYSQL" -u root -N -e "SELECT COUNT(*) FROM \`$T\`" ledesma 2>/dev/null)
    B=$("$MYSQL" -u root -N -e "SELECT COUNT(*) FROM \`$T\`" ledesma_prueba)
    M=" "; [ "$A" != "$B" ] && M="≠" && DIF=1
    printf "  %-22s base: %6s   respaldo: %6s %s\n" "$T" "$A" "$B" "$M"
  done
  "$MYSQL" -u root -e "DROP DATABASE ledesma_prueba"
  if [ $DIF -eq 0 ]; then echo "RESULTADO: OK (el respaldo se restaura completo)"; else echo "RESULTADO: hay diferencias (puede ser normal si se cargaron datos después del respaldo)"; fi
} 2>&1 | tee "$SALIDA"
read -r -t 20 -p "Enter para cerrar"
