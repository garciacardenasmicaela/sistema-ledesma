import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import { CatalogoService } from '../src/catalogo/catalogo.service';

const P = { act: 7000, pm: 40000, pt: 150000, f2m: 70000, col1: 40000, colh: 30000, '%univ': 20, '%muni': 50, '%libre': 100, '%d123': 10 };
const ins = (o: Partial<{ servicio: 'actividad' | 'pileta' | 'colonia'; plan: string | null; hermanos: number; descuento: string }>) =>
  ({ servicio: 'pileta' as const, plan: 'pm', hermanos: 1, descuento: '', ...o });

describe('Importe a pagar', () => {
  it('pileta individual por mes, sin descuento', () => assert.deepEqual(CatalogoService.importe(ins({}), false, P), { base: 40000, pct: 0, total: 40000 }));
  it('estudiante universitario: 20 % menos', () => assert.equal(CatalogoService.importe(ins({ descuento: 'univ' }), false, P).total, 32000));
  it('empleado municipal o jubilado: 50 % menos', () => assert.equal(CatalogoService.importe(ins({ descuento: 'muni' }), false, P).total, 20000));
  it('carnet sin cargo autorizado: 100 % menos', () => assert.equal(CatalogoService.importe(ins({ descuento: 'libre' }), false, P).total, 0));
  it('con discapacidad no paga nada', () => assert.deepEqual(CatalogoService.importe(ins({ plan: 'pt' }), true, P), { base: 150000, pct: 100, total: 0 }));
  it('actividades: incluidas en la cuota básica (no suman aparte)', () => assert.equal(CatalogoService.importe(ins({ servicio: 'actividad', plan: null }), false, P).total, 0));
  it('cuota básica: $7.000 por persona, aunque tenga varias actividades', () =>
    assert.equal(CatalogoService.cuotaBasica([{ descuento: '' }, { descuento: '' }], false, P).total, 7000));
  it('cuota básica: lleva el mayor descuento de sus inscripciones', () =>
    assert.equal(CatalogoService.cuotaBasica([{ descuento: 'univ' }, { descuento: 'muni' }], false, P).total, 3500));
  it('cuota básica: sin cargo con discapacidad o autorización del director', () =>
    assert.equal(CatalogoService.cuotaBasica([{ descuento: '' }], true, P).total, 0));
  it('descuento creado por la administración (10 %)', () => assert.equal(CatalogoService.importe(ins({ descuento: 'd123' }), false, P).total, 36000));
  it('descuento que ya no existe: no descuenta', () => assert.equal(CatalogoService.importe(ins({ descuento: 'zzz' }), false, P).total, 40000));
  it('colonia con 1 chico: $40.000', () => assert.equal(CatalogoService.importe(ins({ servicio: 'colonia', plan: null }), false, P).total, 40000));
  it('colonia con 2 hermanos: $30.000 cada uno', () => assert.equal(CatalogoService.importe(ins({ servicio: 'colonia', plan: null, hermanos: 2 }), false, P).total, 60000));
  it('colonia con 3 hermanos: $30.000 cada uno', () => assert.equal(CatalogoService.importe(ins({ servicio: 'colonia', plan: null, hermanos: 3 }), false, P).total, 90000));
  it('plan inexistente: precio 0 (no rompe)', () => assert.equal(CatalogoService.importe(ins({ plan: 'zzz' }), false, P).total, 0));
});
