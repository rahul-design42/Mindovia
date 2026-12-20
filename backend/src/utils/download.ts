import jwt from 'jsonwebtoken';
import { config } from '../config/env';

/*
 * Files a phone's browser downloads. The browser is not signed in, so the app first asks for a link that carries
 * who asked and for what, and works for five minutes. Whoever asked must still be allowed when it is opened.
 */
export type Download = { what: string; id: string; userId: string; more?: Record<string, string> };

export const downloadLink = (d: Download) => ({ path: `/downloads/${jwt.sign({ dl: d }, config.JWT_SECRET, { expiresIn: '5m' })}` });
export const readDownload = (token: string): Download | null => {
  try {
    const p = jwt.verify(token, config.JWT_SECRET, { algorithms: ['HS256'] }) as any;
    return typeof p.dl?.what === 'string' && typeof p.dl.userId === 'string' && typeof p.dl.id === 'string' ? p.dl : null;
  } catch {
    return null;
  }
};

const cell = (value: unknown) => {
  let v = value === null || value === undefined ? '' : String(value);
  // A spreadsheet runs a cell that starts like a formula. Names come from people, so they are never left like that.
  if (typeof value !== 'number' && /^[=+\-@\t\r]/.test(v)) v = `'${v}`;
  return /[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
};
/** Rows as a file every spreadsheet opens. The mark in front makes Excel read Hindi properly. */
export const csv = (rows: unknown[][]) => `\uFEFF${rows.map((r) => r.map(cell).join(',')).join('\r\n')}\r\n`;
