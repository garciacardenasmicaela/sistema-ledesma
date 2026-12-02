import { strict as assert } from 'node:assert';
import { before, describe, it } from 'node:test';

/**
 * Tests de punta a punta contra la API corriendo (http://localhost:3000, o API_URL).
 * Prueban el sistema como lo usa el navegador: cookie de sesión, protección CSRF, paginado y contadores.
 * Si el backend no está prendido, se saltean.
 */
const API = process.env.API_URL ?? 'http://localhost:3000/api';
const APP = { 'Content-Type': 'application/json', 'X-Requested-With': 'ledesma' };
let cookie = '';
let disponible = false;

const pedir = (ruta: string, init: RequestInit = {}) =>
  fetch(API + ruta, { ...init, headers: { ...APP, ...(cookie ? { Cookie: cookie } : {}), ...(init.headers as Record<string, string> | undefined) } });

describe('API de punta a punta', () => {
  before(async () => {
    try {
      const r = await fetch(`${API}/carnets/verificar/x`, { signal: AbortSignal.timeout(2000) });
      disponible = r.ok;
    } catch {
      disponible = false;
    }
  });

  const caso = (nombre: string, fn: () => Promise<void>) =>
    it(nombre, async (t) => { if (!disponible) return t.skip('el backend no está prendido'); await fn(); });

  caso('un POST sin el encabezado de la app se rechaza (CSRF)', async () => {
    const r = await fetch(`${API}/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
    assert.equal(r.status, 403);
  });

  caso('el ingreso deja la sesión en una cookie httpOnly y no devuelve el token', async () => {
    const r = await pedir('/auth/login', { method: 'POST', body: JSON.stringify({ usuario: 'admin', clave: process.env.ADMIN_CLAVE ?? 'Ledesma2026!' }) });
    assert.equal(r.status, 200);
    const cuerpo = await r.json();
    assert.equal('token' in cuerpo, false);
    const set = r.headers.get('set-cookie') ?? '';
    assert.match(set, /ledesma_sesion=/);
    assert.match(set, /HttpOnly/i);
    assert.match(set, /SameSite=Strict/i);
    cookie = set.split(';')[0];
  });

  caso('con la cookie, /auth/yo responde la sesión', async () => {
    const r = await pedir('/auth/yo');
    assert.equal(r.status, 200);
    assert.equal((await r.json()).usuario.rol, 'admin');
  });

  caso('el listado de personas pagina y los estados suman el total', async () => {
    const todas = await (await pedir('/personas?pagina=1&porPagina=5')).json();
    assert.ok(todas.items.length <= 5);
    let suma = 0;
    for (const e of ['aldia', 'proximo', 'pago', 'exento', 'vencido', 'pendiente', 'nopago']) {
      const p = await (await pedir(`/personas?pagina=1&porPagina=1&estado=${e}`)).json();
      suma += p.total;
    }
    assert.equal(suma, todas.total);
  });

  caso('los contadores de Pagos coinciden con cada pestaña', async () => {
    const r = await (await pedir('/pagos/resumen')).json();
    for (const tab of ['proximo', 'vencido', 'pendiente', 'aldia']) {
      const p = await (await pedir(`/pagos?tab=${tab}&porPagina=1`)).json();
      assert.equal(p.total, r[tab], `pestaña ${tab}`);
    }
    const t = await (await pedir('/pagos?tab=talonario&pagoMes=nopago&porPagina=1')).json();
    assert.equal(t.total, r.talonario);
  });

  caso('guardar la ficha sin cambios no da error 500', async () => {
    const lista = await (await pedir('/personas?pagina=1&porPagina=1')).json();
    const r = await pedir(`/personas/${lista.items[0].id}`, { method: 'PATCH', body: '{}' });
    assert.equal(r.status, 200);
  });

  caso('errores claros: persona inexistente (404) y filtro inválido (400)', async () => {
    assert.equal((await pedir('/personas/99999999')).status, 404);
    assert.equal((await pedir('/personas?estado=cualquiera')).status, 400);
  });

  caso('el CSV trae una línea por persona', async () => {
    const total = (await (await pedir('/personas?pagina=1&porPagina=1')).json()).total;
    const csv = await (await pedir('/personas/exportar.csv')).text();
    assert.equal(csv.trim().split('\r\n').length, total + 1);
  });

  caso('Inicio y Reportes responden', async () => {
    assert.equal((await pedir('/inicio')).status, 200);
    assert.equal((await pedir('/reportes')).status, 200);
  });

  caso('al cerrar sesión, la cookie deja de servir', async () => {
    const r = await pedir('/auth/salir', { method: 'POST', body: '{}' });
    assert.equal(r.status, 200);
    cookie = (r.headers.get('set-cookie') ?? '').split(';')[0];
    assert.equal((await pedir('/auth/yo')).status, 401);
  });
});
