import { BadRequestException } from '@nestjs/common';
import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import { calcularVencimiento, validarCupoActividad, validarCupoColonia } from '../src/personas/reglas';

const HOY = '2026-11-18';
const FIN = '2027-02-28';

describe('Cupos', () => {
  it('actividad con lugar: deja pasar', () => assert.doesNotThrow(() => validarCupoActividad('Natación', 29, 30)));
  it('actividad llena: rechaza con el nombre de la clase', () =>
    assert.throws(() => validarCupoActividad('Natación', 30, 30), (e: unknown) => e instanceof BadRequestException && /Natación no tiene más lugares/.test((e as Error).message)));
  it('actividad pasada de cupo (dato viejo): rechaza', () => assert.throws(() => validarCupoActividad('Vóley', 31, 30), BadRequestException));
  it('colonia: entran justo', () => assert.doesNotThrow(() => validarCupoColonia(247, 3, 250)));
  it('colonia: 3 hermanos no entran si queda 2 lugares', () => assert.throws(() => validarCupoColonia(248, 3, 250), BadRequestException));
});

describe('Vencimiento al registrar un pago', () => {
  const mensual = (estadoPago: 'ok' | 'pendiente', vence: string | null) => ({ servicio: 'pileta' as const, plan: 'pm', estadoPago, vence });

  it('primer pago: un mes desde hoy', () => assert.equal(calcularVencimiento(mensual('pendiente', null), HOY, null), '2026-12-18'));
  it('estaba vencido: un mes desde hoy (no desde el vencimiento viejo)', () => assert.equal(calcularVencimiento(mensual('ok', '2026-10-01'), HOY, null), '2026-12-18'));
  it('paga antes de que venza: suma desde su vencimiento (no pierde días)', () => assert.equal(calcularVencimiento(mensual('ok', '2026-11-25'), HOY, null), '2026-12-25'));
  it('vence hoy y paga hoy: suma desde hoy', () => assert.equal(calcularVencimiento(mensual('ok', HOY), HOY, null), '2026-12-18'));
  it('fin de mes: 31/12 → 31/01', () => assert.equal(calcularVencimiento(mensual('ok', '2026-12-31'), HOY, null), '2027-01-31'));
  it('pileta por temporada: vence al terminar la temporada', () =>
    assert.equal(calcularVencimiento({ servicio: 'pileta', plan: 'f2t', estadoPago: 'pendiente', vence: null }, HOY, FIN), FIN));
  it('colonia: vence al terminar la temporada', () =>
    assert.equal(calcularVencimiento({ servicio: 'colonia', plan: null, estadoPago: 'pendiente', vence: null }, HOY, FIN), FIN));
  it('temporada sin cargar: avisa', () =>
    assert.throws(() => calcularVencimiento({ servicio: 'colonia', plan: null, estadoPago: 'pendiente', vence: null }, HOY, null), /Falta cargar la temporada/));
  it('actividades no tienen vencimiento', () =>
    assert.throws(() => calcularVencimiento({ servicio: 'actividad', plan: null, estadoPago: 'ok', vence: null }, HOY, null), BadRequestException));
});
