/** Fecha de hoy en Tucumán, como 'YYYY-MM-DD' */
export const hoyISO = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Argentina/Tucuman' });

const aUTC = (iso: string) => {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return Date.UTC(y, m - 1, d);
};
const deUTC = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** Días desde hoy hasta la fecha (negativo si ya pasó) */
export const diasHasta = (iso: string, hoy = hoyISO()) => Math.round((aUTC(iso) - aUTC(hoy)) / 864e5);
export const sumarDias = (iso: string, n: number) => deUTC(aUTC(iso) + n * 864e5);

export function sumarMes(iso: string, n = 1) {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  let f = new Date(Date.UTC(y, m - 1 + n, d));
  if (f.getUTCDate() !== d) f = new Date(Date.UTC(y, m + n, 0)); // 31/01 -> 28/02
  return f.toISOString().slice(0, 10);
}

/** 0 = domingo … 6 = sábado */
export const diaSemana = (iso: string) => new Date(aUTC(iso)).getUTCDay();
export const DIA_CODIGO = ['Dom', 'Lun', 'Mar', 'Mie', 'Jue', 'Vie', 'Sab'];

export const edad = (nacimiento: string, hoy = hoyISO()) => {
  let a = Number(hoy.slice(0, 4)) - Number(nacimiento.slice(0, 4));
  if (hoy.slice(5) < nacimiento.slice(5, 10)) a--;
  return a;
};

export const hhmm = (t: string) => (t ?? '').slice(0, 5);
export const seSuperponen = (a1: string, a2: string, b1: string, b2: string) => hhmm(a1) < hhmm(b2) && hhmm(b1) < hhmm(a2);
