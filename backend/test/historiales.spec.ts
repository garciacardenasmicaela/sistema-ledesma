import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import { fechaAR, Reporte, reporteCsv, reportePdf } from '../src/common/reporte';
import { aniosPorCerrar, temporadaTerminada } from '../src/historiales/cierres.service';

const reporte = (filas: number): Reporte => ({
  titulo: 'Pagos y recaudación 2026',
  resumen: ['Recaudado: $ 1.000'],
  columnas: [{ titulo: 'Persona', ancho: 30 }, { titulo: 'Monto', ancho: 10 }],
  secciones: [
    { titulo: 'Enero 2026', filas: Array.from({ length: filas }, (_, i) => [`Pérez, Ñandú ${i}`, '$ 100']) },
    { titulo: 'Febrero 2026', filas: [['García "La Profe"', '$ 50']] },
  ],
});

describe('Cierres: qué períodos se cierran', () => {
  it('cierra todos los años terminados que faltan, sin repetir', () => {
    assert.deepEqual(aniosPorCerrar(2027, null, 2025), [2025, 2026]);
    assert.deepEqual(aniosPorCerrar(2027, 2025, 2025), [2026]);
    assert.deepEqual(aniosPorCerrar(2027, 2026, 2024), []);
  });
  it('nunca cierra el año en curso ni si no hay datos', () => {
    assert.deepEqual(aniosPorCerrar(2026, null, 2026), []);
    assert.deepEqual(aniosPorCerrar(2026, null, null), []);
  });
  it('si la compu estuvo apagada varios años, se pone al día', () => {
    assert.deepEqual(aniosPorCerrar(2030, 2026, 2020), [2027, 2028, 2029]);
  });
  it('la temporada se cierra recién el día después del fin', () => {
    assert.equal(temporadaTerminada('2027-02-28', '2027-02-28'), false);
    assert.equal(temporadaTerminada('2027-02-28', '2027-03-01'), true);
    assert.equal(temporadaTerminada('2027-02-28T00:00:00.000Z', '2027-02-27'), false);
  });
});

describe('Historiales: archivos', () => {
  it('CSV para Excel: BOM, ; , comillas escapadas y columna Sección', () => {
    const txt = reporteCsv(reporte(2)).toString('utf8');
    assert.ok(txt.startsWith('﻿"Sección";"Persona";"Monto"'));
    assert.ok(txt.includes('"Enero 2026";"Pérez, Ñandú 0";"$ 100"'));
    assert.ok(txt.includes('"García ""La Profe"""'));
    assert.equal(txt.trim().split('\r\n').length, 4);
  });
  it('PDF válido y con varias páginas cuando hay muchas filas', () => {
    const pdf = reportePdf(reporte(200));
    const txt = pdf.toString('latin1');
    assert.ok(txt.startsWith('%PDF-'));
    assert.ok(txt.trimEnd().endsWith('%%EOF'));
    assert.ok((txt.match(/\/Type \/Page\b/g) ?? []).length > 3);
  });
  it('PDF de un período sin datos igual se genera', () => {
    const pdf = reportePdf({ ...reporte(0), secciones: [] });
    assert.ok(pdf.toString('latin1').startsWith('%PDF-'));
  });
  it('fecha argentina', () => assert.equal(fechaAR('2026-12-01'), '01/12/2026'));
});
