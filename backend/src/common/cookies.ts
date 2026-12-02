import type { CookieOptions, NextFunction, Request, Response } from 'express';

/** Nombre de la cookie de sesión. El token nunca llega a JavaScript: el navegador la manda sola. */
export const COOKIE_SESION = 'ledesma_sesion';
/** Encabezado que manda la app en cada pedido que modifica datos (protección CSRF). */
export const CABECERA_CSRF = 'x-requested-with';
export const VALOR_CSRF = 'ledesma';

/** Lee una cookie del pedido sin depender de cookie-parser. */
export function leerCookie(req: Request, nombre: string): string | null {
  const crudo = req.headers.cookie;
  if (!crudo) return null;
  for (const parte of crudo.split(';')) {
    const i = parte.indexOf('=');
    if (i > 0 && parte.slice(0, i).trim() === nombre) {
      try {
        return decodeURIComponent(parte.slice(i + 1).trim());
      } catch {
        return null;
      }
    }
  }
  return null;
}

/**
 * Opciones de la cookie:
 *  - httpOnly: ningún script (ni uno malicioso) puede leerla.
 *  - sameSite strict: otro sitio no puede hacer pedidos con la sesión de la persona.
 *  - secure: solo viaja por HTTPS (se activa en producción o con COOKIE_SEGURA=1).
 */
export function opcionesCookie(segundos: number, segura: boolean): CookieOptions {
  return { httpOnly: true, sameSite: 'strict', secure: segura, path: '/api', maxAge: segundos * 1000 };
}

/**
 * Protección CSRF: todo pedido que modifica datos tiene que traer el encabezado de la app.
 * Un formulario o una imagen de otro sitio no puede agregarlo (y con CORS no se le permite).
 */
export function exigirCabeceraApp(req: Request, res: Response, next: NextFunction) {
  const modifica = !['GET', 'HEAD', 'OPTIONS'].includes(req.method);
  if (modifica && req.headers[CABECERA_CSRF] !== VALOR_CSRF) {
    // se responde acá mismo (los middlewares de Express no pasan por los filtros de Nest)
    res.status(403).json({ statusCode: 403, message: 'Pedido rechazado por seguridad. Recargá la página y volvé a intentar.' });
    return;
  }
  next();
}
