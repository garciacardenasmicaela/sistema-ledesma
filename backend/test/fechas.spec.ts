import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import { diaSemana, diasHasta, edad, seSuperponen, sumarDias, sumarMes } from '../src/common/fechas';

describe('Fechas', () => {
  describe('sumarMes (vencimientos mensuales)', () => {
    it('suma un mes común', () => assert.equal(sumarMes('2026-03-15'), '2026-04-15'));
    it('31 de enero → 28 de febrero (año común)', () => assert.equal(sumarMes('2026-01-31'), '2026-02-28'));
    it('31 de enero → 29 de febrero (año bisiesto)', () => assert.equal(sumarMes('2028-01-31'), '2028-02-29'));
    it('31 de marzo → 30 de abril', () => assert.equal(sumarMes('2026-03-31'), '2026-04-30'));
    it('cruza el año: diciembre → enero', () => assert.equal(sumarMes('2026-12-10'), '2027-01-10'));
    it('suma varios meses', () => assert.equal(sumarMes('2026-11-30', 3), '2027-02-28'));
  });

  describe('sumarDias', () => {
    it('cruza fin de mes', () => assert.equal(sumarDias('2026-11-28', 5), '2026-12-03'));
    it('resta días', () => assert.equal(sumarDias('2026-01-02', -3), '2025-12-30'));
    it('no se corre con el cambio de horario', () => assert.equal(sumarDias('2026-03-01', 60), '2026-04-30'));
  });

  describe('diasHasta', () => {
    const hoy = '2026-11-18';
    it('hoy = 0', () => assert.equal(diasHasta('2026-11-18', hoy), 0));
    it('mañana = 1', () => assert.equal(diasHasta('2026-11-19', hoy), 1));
    it('ayer = -1', () => assert.equal(diasHasta('2026-11-17', hoy), -1));
    it('en una semana = 7', () => assert.equal(diasHasta('2026-11-25', hoy), 7));
  });

  describe('edad', () => {
    it('ya cumplió este año', () => assert.equal(edad('2000-03-10', '2026-11-18'), 26));
    it('cumple hoy', () => assert.equal(edad('2000-11-18', '2026-11-18'), 26));
    it('todavía no cumplió', () => assert.equal(edad('2000-11-19', '2026-11-18'), 25));
  });

  describe('diaSemana', () => {
    it('18/11/2026 es miércoles (3)', () => assert.equal(diaSemana('2026-11-18'), 3));
    it('22/11/2026 es domingo (0)', () => assert.equal(diaSemana('2026-11-22'), 0));
  });

  describe('seSuperponen (horarios de clases y alquileres)', () => {
    it('se pisan', () => assert.equal(seSuperponen('18:00', '19:30', '19:00', '20:00'), true));
    it('uno dentro del otro', () => assert.equal(seSuperponen('09:00', '13:00', '10:00', '11:00'), true));
    it('uno termina cuando empieza el otro: NO se pisan', () => assert.equal(seSuperponen('18:00', '19:00', '19:00', '20:00'), false));
    it('separados', () => assert.equal(seSuperponen('08:00', '09:00', '10:00', '11:00'), false));
    it('ignora los segundos de MySQL (HH:MM:SS)', () => assert.equal(seSuperponen('18:00:00', '19:00:00', '18:30', '19:30'), true));
  });
});
