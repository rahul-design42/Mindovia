import dotenv from 'dotenv';
dotenv.config();

/*
 * Every setting the server cannot work without, checked in one place before anything starts.
 * A missing one stops the server with its name; nothing is made up in its place.
 */

const problems: string[] = [];
const needed = (name: string, fine: (v: string) => boolean = () => true, how = ''): string => {
  const value = (process.env[name] ?? '').trim();
  if (!value) problems.push(`${name} is missing`);
  else if (!fine(value)) problems.push(`${name} is not right: ${how}`);
  return value;
};

const JWT_SECRET = needed('JWT_SECRET');
// Messages are stored with this key. With a wrong or missing one, every message would be unreadable later.
const ENCRYPTION_KEY = needed('ENCRYPTION_KEY', (v) => /^[0-9a-f]{64}$/i.test(v), 'it must be 64 letters and numbers (0-9, a-f)');
if (problems.length) throw new Error(`The server cannot start. ${problems.join('. ')}.`);

const NODE_ENV = process.env.NODE_ENV || 'development';

/** Render sets RENDER on its machines, whatever NODE_ENV says there. */
export const hosted = () => !!process.env.RENDER;

/**
 * Which database to use. MONGO_URI says which server; DB_NAME which database on it.
 * The live server sets no DB_NAME and uses the one in MONGO_URI. A computer used for development must name
 * its own, so that work in progress can never touch the live data.
 */
export const database = () => {
  const uri = (process.env.MONGO_URI ?? '').trim();
  if (!uri) throw new Error('The server cannot start. MONGO_URI is missing.');
  const name = (process.env.DB_NAME ?? '').trim();
  const local = /^mongodb:\/\/(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(uri);
  if (!name && !local && !hosted() && NODE_ENV !== 'production') {
    throw new Error('DB_NAME is missing. On your own computer it must name the development database, for example DB_NAME=mindovia_dev. The database in MONGO_URI is the live one.');
  }
  return { uri, name: name || undefined };
};

/** Settings without which the server runs but a part of it does not. Said once, when it starts. */
export const missingParts = () =>
  Object.entries({
    'sign-up and password emails': ['BREVO_API_KEY', 'MAIL_FROM'],
    'past papers': process.env.LIBRARY_DIR ? [] : ['FIREBASE_SERVICE_ACCOUNT'],
    'pictures and files': ['CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET']
  }).flatMap(([what, names]) => {
    const absent = names.filter((n) => !process.env[n]);
    return absent.length ? [`${what} will not work: ${absent.join(', ')} missing`] : [];
  });

export const config = { PORT: process.env.PORT || 3000, JWT_SECRET, ENCRYPTION_KEY, NODE_ENV };
