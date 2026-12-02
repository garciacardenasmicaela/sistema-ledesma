/** Últimos errores del servidor (en memoria) para el panel "Estado del sistema". */
export interface ErrorReciente { cuando: string; donde: string; mensaje: string }
const MAX = 30;
const lista: ErrorReciente[] = [];

export function anotarError(donde: string, mensaje: string) {
  lista.unshift({ cuando: new Date().toISOString(), donde: donde.slice(0, 120), mensaje: mensaje.slice(0, 300) });
  if (lista.length > MAX) lista.length = MAX;
}

export const erroresRecientes = () => [...lista];
