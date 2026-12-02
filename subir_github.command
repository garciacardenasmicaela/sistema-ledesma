#!/bin/bash
cd "$(dirname "$0")"
echo "== Subiendo el proyecto a GitHub =="
[ -d .git ] || git init -b main
git add -A
git -c user.name="Micaela Garcia Cardenas" -c user.email="garciacardenasmicaela@users.noreply.github.com" commit -m "Sistema de gestión del Complejo Deportivo Ledesma" || true
git branch -M main
git remote remove origin 2>/dev/null
git remote add origin https://github.com/garciacardenasmicaela/sistema-ledesma.git
git push -u origin main
echo
echo "Listo: https://github.com/garciacardenasmicaela/sistema-ledesma"
read -p "Enter para cerrar"
