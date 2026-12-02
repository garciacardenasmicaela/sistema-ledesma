#!/bin/bash
cd "$(dirname "$0")/frontend"
echo "Instalando Angular Material..."
npm install @angular/material@~20.2.0 @angular/cdk@~20.2.0 @angular/animations@~20.3.0 --no-audit --no-fund && echo "LISTO_MATERIAL" || echo "ERROR_MATERIAL"
