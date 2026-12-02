import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import { estadoInscripcion, estadoPersona, HABILITADOS } from '../src/personas/estado';

const HOY = '2026-11-18';
const pileta = (vence: string | null, estadoPago: 'ok' | 'pendiente' = 'ok') => ({ servicio: 'pileta' as const, pagoMes: false, estadoPago, vence });
const actividad = (pagoMes: boolean) => ({ servicio: 'actividad' as const, pagoMes, estadoPago: 'ok' as const, vence: null });

describe('Estado de pago de una inscripción', () => {
  describe('pileta y colonia (por vencimiento)', () => {
    it('vence en más de 7 días → al día', () => assert.equal(estadoInscripcion(pileta('2026-12-18'), false, HOY), 'aldia'));
    it('vence justo en 7 días → vence pronto', () => assert.equal(estadoInscripcion(pileta('2026-11-25'), false, HOY), 'proximo'));
    it('vence en 8 días → al día', () => assert.equal(estadoInscripcion(pileta('2026-11-26'), false, HOY), 'aldia'));
    it('vence hoy → vence pronto (todavía habilita)', () => assert.equal(estadoInscripcion(pileta(HOY), false, HOY), 'proximo'));
    it('venció ayer → vencido', () => assert.equal(estadoInscripcion(pileta('2026-11-17'), false, HOY), 'vencido'));
    it('nunca pagó → pago pendiente', () => assert.equal(estadoInscripcion(pileta(null, 'pendiente'), false, HOY), 'pendiente'));
    it('sin fecha de vencimiento → pago pendiente', () => assert.equal(estadoInscripcion(pileta(null), false, HOY), 'pendiente'));
  });

  describe('actividades (talonario del mes)', () => {
    it('pagó el mes', () => assert.equal(estadoInscripcion(actividad(true), false, HOY), 'pago'));
    it('no pagó el mes', () => assert.equal(estadoInscripcion(actividad(false), false, HOY), 'nopago'));
  });

  describe('discapacidad', () => {
    it('siempre sin cargo, aunque esté vencido', () => assert.equal(estadoInscripcion(pileta('2020-01-01'), true, HOY), 'exento'));
    it('siempre sin cargo en actividades', () => assert.equal(estadoInscripcion(actividad(false), true, HOY), 'exento'));
  });

  it('solo al día, vence pronto, pagó y sin cargo habilitan el carnet', () => {
    assert.deepEqual([...HABILITADOS].sort(), ['aldia', 'exento', 'pago', 'proximo']);
  });
});

describe('Estado de una persona (varias inscripciones)', () => {
  it('si alguna inscripción habilita, la persona está habilitada', () => {
    assert.deepEqual(estadoPersona(['vencido', 'pago']), { estado: 'pago', habilitado: true });
  });
  it('si ninguna habilita, manda la primera', () => {
    assert.deepEqual(estadoPersona(['vencido', 'nopago']), { estado: 'vencido', habilitado: false });
  });
  it('sin inscripciones → pago pendiente, no habilitada', () => {
    assert.deepEqual(estadoPersona([]), { estado: 'pendiente', habilitado: false });
  });
  it('vence pronto sigue habilitando', () => {
    assert.equal(estadoPersona(['proximo']).habilitado, true);
  });
  it('sin la cuota básica del mes no está habilitada, aunque la pileta esté al día', () => {
    assert.deepEqual(estadoPersona(['aldia'], { exento: false, cuotaMes: false }), { estado: 'nopago', habilitado: false });
  });
  it('con la cuota del mes paga, manda la inscripción que habilita', () => {
    assert.deepEqual(estadoPersona(['aldia'], { exento: false, cuotaMes: true }), { estado: 'aldia', habilitado: true });
  });
  it('exenta: sin cargo aunque no haya pagado la cuota', () => {
    assert.deepEqual(estadoPersona(['nopago'], { exento: true, cuotaMes: false }), { estado: 'exento', habilitado: true });
  });
});
