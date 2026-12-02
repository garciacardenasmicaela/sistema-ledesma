import { HttpException } from '@nestjs/common';
import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import { exigirCabeceraApp, leerCookie } from '../src/common/cookies';
import { gunzipSync } from 'node:zlib';
import { CacheTTL, comprimirJson, LimiteIntentos, limitePedidos } from '../src/common/seguridad';

describe('Límite de intentos de ingreso', () => {
  it('bloquea después de N fallos', () => {
    const l = new LimiteIntentos(3, 60_000);
    for (let i = 0; i < 3; i++) { l.verificar('ip|ana'); l.fallo('ip|ana'); }
    assert.throws(() => l.verificar('ip|ana'), (e: unknown) => e instanceof HttpException && e.getStatus() === 429);
  });
  it('no afecta a otro usuario', () => {
    const l = new LimiteIntentos(1, 60_000);
    l.fallo('ip|ana');
    assert.doesNotThrow(() => l.verificar('ip|beto'));
  });
  it('un ingreso correcto reinicia el contador', () => {
    const l = new LimiteIntentos(2, 60_000);
    l.fallo('k'); l.fallo('k'); l.exito('k');
    assert.doesNotThrow(() => l.verificar('k'));
  });
});

describe('Caché con vencimiento', () => {
  it('no vuelve a consultar mientras está vigente', async () => {
    const c = new CacheTTL<number>(60_000);
    let veces = 0;
    const cargar = async () => ++veces;
    await c.obtener('x', cargar); await c.obtener('x', cargar);
    assert.equal(veces, 1);
  });
  it('al borrar, vuelve a consultar', async () => {
    const c = new CacheTTL<number>(60_000);
    let veces = 0;
    await c.obtener('x', async () => ++veces); c.borrar(); await c.obtener('x', async () => ++veces);
    assert.equal(veces, 2);
  });
});

describe('Cookie de sesión y protección CSRF', () => {
  const req = (h: Record<string, string>, method = 'POST') => ({ headers: h, method }) as never;
  it('lee la cookie entre varias', () => assert.equal(leerCookie(req({ cookie: 'a=1; ledesma_sesion=abc.def; b=2' }), 'ledesma_sesion'), 'abc.def'));
  it('sin cookie → null', () => assert.equal(leerCookie(req({}), 'ledesma_sesion'), null));

  const correr = (h: Record<string, string>, method: string) => {
    let estado = 0; let siguio = false;
    const res = { status: (s: number) => { estado = s; return { json: () => undefined }; } };
    exigirCabeceraApp(req(h, method), res as never, () => { siguio = true; });
    return { estado, siguio };
  };
  it('rechaza un POST sin el encabezado de la app', () => assert.deepEqual(correr({}, 'POST'), { estado: 403, siguio: false }));
  it('acepta un POST con el encabezado', () => assert.deepEqual(correr({ 'x-requested-with': 'ledesma' }, 'POST'), { estado: 0, siguio: true }));
  it('los GET no necesitan encabezado', () => assert.deepEqual(correr({}, 'GET'), { estado: 0, siguio: true }));
});

describe('Límite de pedidos por IP', () => {
  const correr = (mw: ReturnType<typeof limitePedidos>, ip: string) => {
    let estado = 0; let siguio = false;
    const res = { setHeader: () => undefined, status: (s: number) => { estado = s; return { json: () => undefined }; } };
    mw({ ip, path: '/api/x', method: 'GET', socket: {} } as never, res as never, () => { siguio = true; });
    return { estado, siguio };
  };
  it('deja pasar hasta el máximo y después responde 429', () => {
    const mw = limitePedidos(3, 60_000);
    for (let i = 0; i < 3; i++) assert.equal(correr(mw, '1.1.1.1').siguio, true);
    assert.deepEqual(correr(mw, '1.1.1.1'), { estado: 429, siguio: false });
  });
  it('cada IP tiene su propio contador', () => {
    const mw = limitePedidos(1, 60_000);
    correr(mw, '1.1.1.1');
    assert.equal(correr(mw, '2.2.2.2').siguio, true);
  });
});

describe('Compresión de respuestas JSON', () => {
  const enviar = (acepta: string, cuerpo: string) => {
    const cab: Record<string, unknown> = { 'Content-Type': 'application/json' };
    let salida: unknown;
    const res = { getHeader: (k: string) => cab[k], setHeader: (k: string, v: unknown) => { cab[k] = v; }, send: (b: unknown) => { salida = b; return res; } };
    comprimirJson({ headers: { 'accept-encoding': acepta } } as never, res as never, () => undefined);
    (res.send as (b: unknown) => unknown)(cuerpo);
    return { cab, salida };
  };
  const grande = JSON.stringify(Array.from({ length: 500 }, (_, i) => ({ id: i, apellido: 'Fernández', nombre: 'Lucía' })));
  it('comprime un listado grande con gzip', () => {
    const r = enviar('gzip, deflate', grande);
    assert.equal(r.cab['Content-Encoding'], 'gzip');
    assert.ok(Buffer.isBuffer(r.salida) && (r.salida as Buffer).length < grande.length / 5);
    assert.equal(gunzipSync(r.salida as Buffer).toString(), grande);
  });
  it('no comprime respuestas chicas', () => assert.equal(enviar('gzip', '{"ok":true}').cab['Content-Encoding'], undefined));
  it('no comprime si el navegador no lo acepta', () => assert.equal(enviar('', grande).cab['Content-Encoding'], undefined));
});
