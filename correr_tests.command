#!/bin/bash
# Corre los tests automáticos del backend (doble clic).
cd "$(dirname "$0")/backend"
npm test 2>&1 | tee ../.sync/resultado_tests.txt
read -r -t 30 -p "Enter para cerrar"
