import { HttpException, HttpStatus } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { gzipSync } from 'zlib';

/** Cabeceras de seguridad básicas (lo esencial de helmet, sin dependencias). */
export function cabecerasSeguras(_req: Request, res: Response, next: NextFunction) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-site');
  res.removeHeader('X-Powered-By');
  next();
}

/**
 * Límite de intentos fallidos (por clave: IP + usuario).
 * En memoria: alcanza para un solo servidor; con varios se pasa a Redis.
 */
export class LimiteIntentos {
  private fallos = new Map<string, { n: number; desde: number }>();

  constructor(private readonly max: number, private readonly ventanaMs: number) {
    // limpieza periódica para que el mapa no crezca sin fin
    setInterval(() => this.limpiar(), ventanaMs).unref();
  }

  verificar(clave: string) {
    const f = this.fallos.get(clave);
    if (f && Date.now() - f.desde < this.ventanaMs && f.n >= this.max) {
      const min = Math.ceil((this.ventanaMs - (Date.now() - f.desde)) / 60000);
      throw new HttpException(`Demasiados intentos. Esperá ${min} minuto${min === 1 ? '' : 's'} y volvé a probar.`, HttpStatus.TOO_MANY_REQUESTS);
    }
  }

  fallo(clave: string) {
    const f = this.fallos.get(clave);
    if (!f || Date.now() - f.desde >= this.ventanaMs) this.fallos.set(clave, { n: 1, desde: Date.now() });
    else f.n++;
  }

  exito(clave: string) {
    this.fallos.delete(clave);
  }

  private limpiar() {
    const ahora = Date.now();
    for (const [k, f] of this.fallos) if (ahora - f.desde >= this.ventanaMs) this.fallos.delete(k);
  }
}

/** Caché chica en memoria con vencimiento (para datos que cambian poco). */
export class CacheTTL<T> {
  private datos = new Map<string, { v: T; hasta: number }>();
  constructor(private readonly ms: number, private readonly max = 5000) {}

  async obtener(clave: string, cargar: () => Promise<T>): Promise<T> {
    const c = this.datos.get(clave);
    if (c && c.hasta > Date.now()) return c.v;
    const v = await cargar();
    if (this.datos.size >= this.max) this.datos.clear();
    this.datos.set(clave, { v, hasta: Date.now() + this.ms });
    return v;
  }

  borrar(clave?: string) {
    if (clave === undefined) this.datos.clear();
    else this.datos.delete(clave);
  }
}

/**
 * Comprime con gzip las respuestas JSON grandes (listados, padrón de carnets).
 * Un listado de 200 KB viaja en ~25 KB: clave con datos móviles. Sin dependencias.
 */
export function comprimirJson(req: Request, res: Response, next: NextFunction) {
  const acepta = String(req.headers['accept-encoding'] ?? '');
  if (!/\bgzip\b/.test(acepta)) return next();
  const enviar = res.send.bind(res);
  res.send = (cuerpo?: unknown) => {
    const tipo = String(res.getHeader('Content-Type') ?? '');
    if ((typeof cuerpo === 'string' || Buffer.isBuffer(cuerpo)) && /json|text\/csv/.test(tipo) && !res.getHeader('Content-Encoding')) {
      const buf = Buffer.isBuffer(cuerpo) ? cuerpo : Buffer.from(cuerpo as string);
      if (buf.length > 2048) {
        const gz = gzipSync(buf, { level: 5 });
        res.setHeader('Content-Encoding', 'gzip');
        res.setHeader('Vary', 'Accept-Encoding');
        res.setHeader('Content-Length', gz.length);
        return enviar(gz);
      }
    }
    return enviar(cuerpo as never);
  };
  next();
}

/**
 * Límite de pedidos por IP (ventana fija). Protege de abusos y de scripts que hagan miles de pedidos.
 * En memoria: alcanza para un servidor; con varios, se pasa a Redis.
 */
export function limitePedidos(max: number, ventanaMs: number, filtro: (req: Request) => boolean = () => true) {
  const cuentas = new Map<string, { n: number; desde: number }>();
  setInterval(() => {
    const ahora = Date.now();
    for (const [k, v] of cuentas) if (ahora - v.desde >= ventanaMs) cuentas.delete(k);
  }, ventanaMs).unref();
  return (req: Request, res: Response, next: NextFunction) => {
    if (!filtro(req)) return next();
    const ip = req.ip ?? req.socket.remoteAddress ?? '?';
    const ahora = Date.now();
    const c = cuentas.get(ip);
    if (!c || ahora - c.desde >= ventanaMs) cuentas.set(ip, { n: 1, desde: ahora });
    else if (++c.n > max) {
      res.setHeader('Retry-After', Math.ceil((ventanaMs - (ahora - c.desde)) / 1000));
      res.status(429).json({ statusCode: 429, message: 'Demasiados pedidos seguidos. Esperá un momento y volvé a intentar.' });
      return;
    }
    next();
  };
}
