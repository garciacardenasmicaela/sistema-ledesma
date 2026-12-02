import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import { DocumentoPdf } from '../src/common/pdf';

describe('Generador de PDF', () => {
  const doc = new DocumentoPdf(true);
  doc.nuevaPagina(); doc.texto(40, 40, 'Ñandú · Año 2026 – historial (prueba)', 12, 'negrita');
  doc.nuevaPagina(); doc.texto(40, 40, 'segunda hoja');
  doc.enCadaPagina((n, t) => doc.texto(700, 580, `Página ${n} de ${t}`, 8));
  const pdf = doc.generar('Prueba');
  const txt = pdf.toString('latin1');

  it('empieza y termina como un PDF válido', () => { assert.ok(txt.startsWith('%PDF-1.4')); assert.ok(txt.trimEnd().endsWith('%%EOF')); });
  it('tiene 2 páginas', () => assert.match(txt, /\/Count 2\b/));
  it('acentos y ñ en Latin-1 (WinAnsi)', () => assert.ok(txt.includes('Ñandú')));
  it('escapa los paréntesis del texto', () => assert.ok(txt.includes('\\(prueba\\)')));
  it('el pie se dibuja en todas las páginas', () => { assert.ok(txt.includes('Página 1 de 2')); assert.ok(txt.includes('Página 2 de 2')); });
  it('recorta textos largos', () => assert.ok(doc.recortar('x'.repeat(200), 50, 10).endsWith('…')));
  it('la tabla xref apunta a los objetos', () => {
    const inicio = Number(/startxref\n(\d+)/.exec(txt)![1]);
    assert.ok(txt.slice(inicio).startsWith('xref'));
  });
});
