/**
 * Puts the past papers of `papers/` into Firestore: `npm run papers:upload`.
 * Checks them first, sends only what changed, and changes the list last, so the app never sees a paper that is half there.
 * With `--check` it only says what it would send.
 */
import dotenv from 'dotenv';
dotenv.config();
import { spawnSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { deleteDoc, firestoreReady, getDoc, setDoc } from '../modules/library/firestore';
import { type Entry, readFolder } from '../modules/library/folder';

const DIR = path.resolve(__dirname, '../../../papers');
const LARGEST = 1_000_000; // Firestore takes just over a million bytes in one document

/** Does `work` for every item, a few at a time. The first failure stops it. */
const each = async <T>(items: T[], work: (item: T) => Promise<unknown>) => {
  const rest = [...items];
  await Promise.all(Array.from({ length: 8 }, async () => {
    for (let item = rest.shift(); item !== undefined; item = rest.shift()) await work(item);
  }));
};

export const upload = async (dir: string, only = false) => {
  const papers = readFolder(dir);
  const before: Entry[] = JSON.parse(String((await getDoc('library/catalogue'))?.json ?? '[]'));
  const had = new Map(before.map((e) => [e.id, e]));
  const changed = [...papers.values()].filter((p) => had.get(p.entry.id)?.hash !== p.entry.hash);
  const gone = before.filter((e) => !papers.has(e.id));
  const pictures = changed.flatMap((p) => p.entry.pictures.map((file) => ({ at: `pictures/${p.entry.id}~${file}`, file: path.join(p.folder, file) })));
  for (const p of changed) if (Buffer.byteLength(p.json) > LARGEST) throw new Error(`${p.entry.id} is too large for one document`);
  console.log(`${papers.size} papers here, ${before.length} in Firestore. To send: ${changed.length} papers, ${pictures.length} pictures. To take away: ${gone.length}.`);
  if (only || (!changed.length && !gone.length)) return { sent: 0, gone: 0 };

  await each(pictures, (p) => setDoc(p.at, { type: 'image/png', data: fs.readFileSync(p.file) }));
  await each(changed, (p) => setDoc(`papers/${p.entry.id}`, { title: p.entry.title, exam: p.entry.exam, branch: p.entry.branch, year: p.entry.year, hash: p.entry.hash, json: p.json }));
  await setDoc('library/catalogue', { json: JSON.stringify([...papers.values()].map((p) => p.entry)), updatedAt: new Date().toISOString() });
  // Only what the new list no longer names.
  const kept = new Set([...papers.values()].flatMap((p) => p.entry.pictures.map((f) => `${p.entry.id}~${f}`)));
  await each(before.flatMap((e) => e.pictures.map((f) => `${e.id}~${f}`)).filter((f) => !kept.has(f)), (f) => deleteDoc(`pictures/${f}`));
  await each(gone, (e) => deleteDoc(`papers/${e.id}`));
  console.log('Done.');
  return { sent: changed.length, gone: gone.length };
};

if (require.main === module) {
  (async () => {
    if (!firestoreReady()) throw new Error('FIREBASE_SERVICE_ACCOUNT is missing in backend/.env');
    const check = spawnSync(process.execPath, [path.join(DIR, 'tools/check.js')], { encoding: 'utf8' });
    if (check.status !== 0) throw new Error(`The papers do not pass their check:\n${(check.stdout + check.stderr).split('\n').filter((l) => l && !l.startsWith('ok')).join('\n')}`);
    await upload(DIR, process.argv.includes('--check'));
  })().catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
}
