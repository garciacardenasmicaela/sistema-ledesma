import { hoyISO } from './fechas';
import { DocumentoPdf } from './pdf';

/**
 * Generador de reportes tabulares en PDF (A4 apaisado) y CSV para Excel.
 * Lo usan todos los historiales: alquileres, pagos, temporadas, actividades, colegios, pedidos, personas.
 */
export interface Columna {
  titulo: string;
  /** ancho relativo (se reparte el ancho de la hoja) */
  ancho: number;
}

export interface Seccion {
  /** título de la sección (por ejemplo, el nombre de la actividad) */
  titulo?: string;
  filas: (string | number | null | undefined)[][];
}

export interface Reporte {
  titulo: string;
  /** líneas de resumen debajo del título (totales, períodos) */
  resumen: string[];
  columnas: Columna[];
  secciones: Seccion[];
}

const AZUL: [number, number, number] = [0.039, 0.165, 0.42];
const GRIS: [number, number, number] = [0.36, 0.4, 0.51];
const TINTA: [number, number, number] = [0.1, 0.14, 0.25];
const fechaAR = (iso: string) => iso.slice(0, 10).split('-').reverse().join('/');

export function reportePdf(r: Reporte): Buffer {
  const doc = new DocumentoPdf(true);
  const M = 36;
  const util = doc.ancho - 2 * M;
  const totalAnchos = r.columnas.reduce((s, c) => s + c.ancho, 0);
  const anchos = r.columnas.map((c) => (c.ancho / totalAnchos) * util);
  const ALTO_FILA = 17;

  const cabeceraTabla = (y: number) => {
    doc.rect(M, y, util, 18, [0.953, 0.965, 0.984]);
    let x = M + 5;
    r.columnas.forEach((c, i) => { doc.texto(x, y + 12.5, doc.recortar(c.titulo.toUpperCase(), anchos[i] - 6, 7), 7, 'negrita', GRIS); x += anchos[i]; });
    return y + 18;
  };

  const hoja = (primera: boolean) => {
    doc.nuevaPagina();
    doc.rect(0, 0, doc.ancho, 54, AZUL);
    doc.texto(M, 24, 'Municipalidad de San Miguel de Tucumán · Dirección de Deportes y Recreación', 9, 'normal', [0.85, 0.9, 1]);
    doc.texto(M, 42, doc.recortar(`Complejo Deportivo Ledesma · ${r.titulo}`, util, 15), 15, 'negrita', [1, 1, 1]);
    let y = 74;
    if (primera) {
      for (const linea of r.resumen) {
        doc.texto(M, y, doc.recortar(linea, util, 9.5), 9.5, y === 74 ? 'negrita' : 'normal', y === 74 ? TINTA : GRIS);
        y += 14;
      }
      y += 6;
    }
    return y;
  };

  let y = hoja(true);
  let tablaAbierta = false;
  for (const s of r.secciones) {
    if (s.titulo) {
      if (y + 24 + ALTO_FILA > doc.alto - 40) { y = hoja(false); }
      y += 8;
      doc.texto(M, y + 10, doc.recortar(s.titulo, util, 11), 11, 'negrita', AZUL);
      y += 16;
      tablaAbierta = false;
    }
    if (!tablaAbierta) { y = cabeceraTabla(y); tablaAbierta = true; }
    if (!s.filas.length) {
      doc.texto(M + 5, y + 12, 'Sin registros', 8.5, 'normal', GRIS);
      y += ALTO_FILA;
    }
    for (const f of s.filas) {
      if (y + ALTO_FILA > doc.alto - 40) { y = cabeceraTabla(hoja(false)); }
      let x = M + 5;
      f.forEach((v, i) => { doc.texto(x, y + 12, doc.recortar(String(v ?? ''), anchos[i] - 6, 8), 8, i === 0 ? 'negrita' : 'normal', TINTA); x += anchos[i]; });
      doc.linea(M, y + ALTO_FILA, doc.ancho - M, y + ALTO_FILA);
      y += ALTO_FILA;
    }
  }

  const generado = fechaAR(hoyISO());
  doc.enCadaPagina((n, total) => {
    doc.texto(M, doc.alto - 20, `Generado automáticamente el ${generado} por el Sistema de gestión del Complejo Deportivo Ledesma`, 7.5, 'normal', GRIS);
    doc.texto(doc.ancho - M - 70, doc.alto - 20, `Página ${n} de ${total}`, 7.5, 'negrita', GRIS);
  });
  return doc.generar(r.titulo);
}

/** CSV para Excel: separado por ';', con BOM (acentos) y una columna "Sección" si hay secciones con título. */
export function reporteCsv(r: Reporte): Buffer {
  const celda = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const conSeccion = r.secciones.some((s) => s.titulo);
  const lineas = [[...(conSeccion ? ['Sección'] : []), ...r.columnas.map((c) => c.titulo)].map(celda).join(';')];
  for (const s of r.secciones) for (const f of s.filas) lineas.push([...(conSeccion ? [s.titulo ?? ''] : []), ...f].map(celda).join(';'));
  return Buffer.from('﻿' + lineas.join('\r\n') + '\r\n', 'utf8');
}

export const pesosTexto = (n: number) => `$ ${Math.round(n).toLocaleString('es-AR')}`;
export { fechaAR };
