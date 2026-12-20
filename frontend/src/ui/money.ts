/* Money travels and is kept as whole paise; only here it becomes rupees. No part of React is used here. */

/** Written out by hand: not every phone's engine groups numbers the Indian way. */
export const rupees = (paise: number) => {
  const whole = String(Math.floor(Math.abs(paise) / 100));
  const head = whole.slice(0, -3).replace(/\B(?=(\d{2})+$)/g, ',');
  const rest = Math.abs(paise) % 100;
  return `${paise < 0 ? '−' : ''}₹${head ? `${head},` : ''}${whole.slice(-3)}${rest ? `.${String(rest).padStart(2, '0')}` : ''}`;
};
/** What someone typed, as paise. Null when it is not an amount above nothing. */
export const paiseOf = (typed: string) => {
  const m = typed.replace(/[₹,\s]/g, '').match(/^(\d{1,9})(?:\.(\d{1,2}))?$/);
  return m ? Number(m[1]) * 100 + Number((m[2] ?? '').padEnd(2, '0')) || null : null;
};
/** For a field that already has an amount. */
export const typedOf = (paise: number) => (paise ? String(paise % 100 ? (paise / 100).toFixed(2) : paise / 100) : '');
