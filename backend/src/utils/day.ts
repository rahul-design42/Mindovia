import ApiError from './ApiError';

/* Days as people in India count them, written 'YYYY-MM-DD'. Such texts sort and compare as days. */

const INDIA = 5.5 * 3600_000;
export const dayOf = (at: Date | number = Date.now()) => new Date(Number(at) + INDIA).toISOString().slice(0, 10);
/** The moment a day begins in India. */
export const startOf = (day: string) => new Date(Date.parse(`${day}T00:00:00Z`) - INDIA);
export const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86400_000).toISOString().slice(0, 10);
export const isDay = (v: unknown): v is string =>
  typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) && addDays(v, 0) === v;
export const readDay = (v: unknown, message = 'Choose a day') => {
  if (!isDay(v)) throw new ApiError(400, message);
  return v;
};
/** 'YYYY-MM' as its first and last day, or null for anything else. */
export const monthOf = (v: unknown) => {
  if (typeof v !== 'string' || !isDay(`${v}-01`)) return null;
  const [y, m] = v.split('-').map(Number);
  return { from: `${v}-01`, to: new Date(Date.UTC(y as number, m as number, 0)).toISOString().slice(0, 10) };
};
/** '5 Jan 2027' */
export const dayText = (day: string) => new Date(`${day}T00:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
