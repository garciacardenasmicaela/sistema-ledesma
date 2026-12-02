import { HttpContext, HttpContextToken } from '@angular/common/http';

/** El pedido no muestra la alerta de error automática (la pantalla la maneja). */
export const SIN_ALERTA_ERROR = new HttpContextToken<boolean>(() => false);
/** El pedido no muestra la alerta de éxito automática. */
export const SIN_ALERTA_EXITO = new HttpContextToken<boolean>(() => false);
/** El pedido no muestra el spinner global (por ejemplo, actualizaciones en segundo plano). */
export const SIN_SPINNER = new HttpContextToken<boolean>(() => false);
/** Texto propio para la alerta de éxito. */
export const MENSAJE_EXITO = new HttpContextToken<string | null>(() => null);

/** Atajos para armar el contexto de un pedido. */
export const silencioso = () => new HttpContext().set(SIN_ALERTA_ERROR, true).set(SIN_ALERTA_EXITO, true);
export const enSegundoPlano = () => silencioso().set(SIN_SPINNER, true);
export const conMensaje = (texto: string) => new HttpContext().set(MENSAJE_EXITO, texto);
