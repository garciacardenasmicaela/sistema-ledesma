#!/bin/bash
# Restaura la base de datos desde un respaldo (doble clic).
cd "$(dirname "$0")"
R="$(pwd)"
MYSQL="$(command -v mysql || echo /Applications/XAMPP/xamppfiles/bin/mysql)"
DIR="$(grep -E '^RESPALDOS_DIR=' backend/.env 2>/dev/null | cut -d= -f2-)"
DIR="${DIR:-$R/respaldos}"

echo "== Restaurar un respaldo · Complejo Ledesma =="
echo "Carpeta: $DIR"
echo
if ! "$MYSQL" -u root -e "SELECT 1" >/dev/null 2>&1; then
  echo "MySQL no responde. Abrí XAMPP, iniciá MySQL y volvé a abrir este archivo."; read -r -p "Enter para cerrar"; exit 1
fi
LISTA=($(ls -1t "$DIR"/ledesma-*.sql.gz 2>/dev/null | head -20))
if [ ${#LISTA[@]} -eq 0 ]; then echo "No hay respaldos en esa carpeta."; read -r -p "Enter para cerrar"; exit 1; fi
for i in "${!LISTA[@]}"; do echo "  $((i+1))) $(basename "${LISTA[$i]}")"; done
echo
read -r -p "Número del respaldo a restaurar (Enter = el más nuevo): " N
N="${N:-1}"
F="${LISTA[$((N-1))]}"
if [ -z "$F" ]; then echo "Opción inválida."; read -r -p "Enter para cerrar"; exit 1; fi
echo
echo "ATENCIÓN: se reemplazan TODOS los datos actuales por los de $(basename "$F")."
read -r -p "Escribí SI para continuar: " OK
if [ "$OK" != "SI" ]; then echo "Cancelado: no se cambió nada."; read -r -p "Enter para cerrar"; exit 0; fi

"$MYSQL" -u root -e "CREATE DATABASE IF NOT EXISTS ledesma CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci" &&
gunzip -c "$F" | "$MYSQL" -u root ledesma
if [ $? -ne 0 ]; then echo "Hubo un error al restaurar."; read -r -p "Enter para cerrar"; exit 1; fi
if [ -d "$DIR/archivos" ]; then mkdir -p backend/uploads && cp -R -n "$DIR/archivos/" backend/uploads/ 2>/dev/null; fi
echo
echo "Listo: base restaurada desde $(basename "$F"). Para verlo, cerrá las ventanas del sistema y abrí iniciar.command (NO uses reiniciar.command: ese borra todo y carga datos de ejemplo)."
read -r -p "Enter para cerrar"
