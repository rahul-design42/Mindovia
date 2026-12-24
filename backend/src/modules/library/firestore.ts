import fs from 'fs';
import path from 'path';
import jwt from 'jsonwebtoken';

/*
 * The little of Firestore that the library needs, over its web interface: read, write and delete one document.
 * FIREBASE_SERVICE_ACCOUNT is the key of the Firebase project: the JSON itself, or the name of the file it is in.
 * Only this server (and the upload script) has it. The app never talks to Firestore.
 */

type Key = { project_id: string; client_email: string; private_key: string };
export type Value = string | number | boolean | Buffer;

const WAIT = 20_000;
/** A Firestore standing in for the real one, in tests. */
const standIn = () => process.env.FIRESTORE_EMULATOR_HOST;

let key: Key | null | undefined;
const readKey = (): Key | null => {
  if (key !== undefined) return key;
  const given = (process.env.FIREBASE_SERVICE_ACCOUNT ?? '').trim();
  if (!given) return (key = null);
  try {
    const text = given.startsWith('{') ? given : fs.readFileSync(path.resolve(__dirname, '../../..', given), 'utf8');
    const read = JSON.parse(text);
    if (!read.project_id || !read.client_email || !read.private_key) throw new Error('something is missing in it');
    return (key = read);
  } catch (e: any) {
    // The message could hold a piece of the key, so it is not repeated.
    console.error(`[library] FIREBASE_SERVICE_ACCOUNT could not be read${e?.code === 'ENOENT' ? ': there is no such file' : ''}`);
    return (key = null);
  }
};
export const firestoreReady = () => !!standIn() || !!readKey();

/** Asks up to three times when the connection drops or Google is busy. Everything asked here can safely be asked twice. */
const ask = async (url: string, options: () => Promise<RequestInit> | RequestInit): Promise<Response> => {
  for (let left = 2; ; left--) {
    const wait = () => new Promise((done) => setTimeout(done, left === 2 ? 300 : 1000));
    try {
      const res = await fetch(url, { ...(await options()), signal: AbortSignal.timeout(WAIT) });
      if (!left || (res.status < 500 && res.status !== 429)) return res;
      await res.body?.cancel();
    } catch (e: any) {
      if (!left || e?.name === 'TimeoutError') throw new Error(`No connection to Google (${e?.cause?.code ?? e?.name})`);
    }
    await wait();
  }
};

let pass: { token: string; until: number } | null = null;
let asking: Promise<string> | null = null;
const token = async (): Promise<string> => {
  if (standIn()) return 'owner';
  if (pass && pass.until > Date.now()) return pass.token;
  asking ??= (async () => {
    const k = readKey();
    if (!k) throw new Error('No Firebase key');
    const url = 'https://oauth2.googleapis.com/token';
    const assertion = jwt.sign({ scope: 'https://www.googleapis.com/auth/datastore' }, k.private_key, {
      algorithm: 'RS256', issuer: k.client_email, audience: url, expiresIn: 3600
    });
    const res = await ask(url, () => ({
      method: 'POST', body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion })
    }));
    if (!res.ok) throw new Error(`Google refused the Firebase key (${res.status})`);
    const got: any = await res.json();
    pass = { token: got.access_token, until: Date.now() + (Number(got.expires_in) - 300) * 1000 };
    return pass.token;
  })().finally(() => {
    asking = null;
  });
  return asking;
};

const call = async (method: string, at: string, body?: unknown) => {
  const host = standIn() ? `http://${standIn()}` : 'https://firestore.googleapis.com';
  const project = standIn() ? 'test' : readKey()?.project_id;
  const pass = await token();
  const res = await ask(`${host}/v1/projects/${project}/databases/(default)/documents/${at}`, () => ({
    method, headers: { authorization: `Bearer ${pass}`, 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body)
  }));
  if (res.ok) return (await res.json()) as any;
  const why: any = await res.json().catch(() => null);
  // "Document … not found" is an answer. The same number is given when the whole database is missing, which is a fault.
  if (res.status === 404 && method === 'GET' && /^Document /.test(why?.error?.message ?? '')) return null;
  throw new Error(`Firestore ${method} ${at}: ${res.status} ${why?.error?.message ?? ''}`.trim());
};

/** The fields of a document, or null when there is none. */
export const getDoc = async (at: string): Promise<Record<string, Value> | null> => {
  const doc = await call('GET', at);
  if (!doc) return null;
  return Object.fromEntries(Object.entries<any>(doc.fields ?? {}).map(([k, v]) => [
    k,
    v.bytesValue !== undefined
      ? Buffer.from(v.bytesValue, 'base64')
      : v.booleanValue !== undefined
        ? !!v.booleanValue
        : v.integerValue !== undefined
          ? Number(v.integerValue)
          : (v.stringValue ?? '')
  ]));
};
/** Writes a whole document, whether it is there already or not. */
export const setDoc = (at: string, fields: Record<string, Value>) =>
  call('PATCH', at, {
    fields: Object.fromEntries(Object.entries(fields).map(([k, v]) => [
      k,
      Buffer.isBuffer(v)
        ? { bytesValue: v.toString('base64') }
        : typeof v === 'boolean'
          ? { booleanValue: v }
          : typeof v === 'number'
            ? { integerValue: String(v) }
            : { stringValue: v }
    ]))
  });
export const deleteDoc = (at: string) => call('DELETE', at);
