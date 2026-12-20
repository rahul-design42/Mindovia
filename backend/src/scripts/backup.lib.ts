import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import mongoose from 'mongoose';

/*
 * Backups of a whole database, as files.
 *
 * One folder per backup: `<collection>.bson.gz` holds the documents exactly as MongoDB stores them, one after another
 * (the format of MongoDB's own mongodump, so its mongorestore can read them too), and `manifest.json` the indexes, how
 * many documents there are, and a checksum of each file. A backup without a manifest was cut short and is refused.
 *
 * It holds everything, personal data included: the folder can be read by its owner only and is never put in git.
 * Messages in it stay encrypted and need the same ENCRYPTION_KEY. Pictures and files are with Cloudinary, not here.
 */

type Db = mongoose.mongo.Db;
const { BSON } = mongoose.mongo;
type Entry = { name: string; documents: number; bytes: number; sha256: string; indexes: any[] };
type Manifest = { database: string; at: string; collections: Entry[] };
const sha = (b: Buffer) => crypto.createHash('sha256').update(b).digest('hex');
const fileOf = (name: string) => `${encodeURIComponent(name)}.bson.gz`;

const names = async (db: Db) =>
  (await db.listCollections({ type: 'collection' }, { nameOnly: true }).toArray()).map((c) => c.name).filter((n) => !n.startsWith('system.')).sort();

/** Cuts a file back into its documents. Each one starts with its own length. */
const split = (all: Buffer) => {
  const docs: Buffer[] = [];
  for (let at = 0; at < all.length;) {
    const size = all.length - at >= 4 ? all.readInt32LE(at) : 0;
    if (size < 5 || at + size > all.length) throw new Error('a file is damaged');
    docs.push(all.subarray(at, at + size));
    at += size;
  }
  return docs;
};

/** Only reads from the database. All collections are read as they were at one moment. */
export const backup = async (client: mongoose.mongo.MongoClient, db: Db, root: string) => {
  const at = new Date();
  const folder = path.join(root, `${db.databaseName}-${at.toISOString().replace(/[:.]/g, '-')}`);
  fs.mkdirSync(root, { recursive: true, mode: 0o700 });
  fs.mkdirSync(folder, { mode: 0o700 });
  const session = client.startSession({ snapshot: true });
  const collections: Entry[] = [];
  try {
    for (const name of await names(db)) {
      const found = (await db.collection(name).find({}, { raw: true, session }).toArray()) as unknown as Buffer[];
      const all = Buffer.concat(found);
      fs.writeFileSync(path.join(folder, fileOf(name)), zlib.gzipSync(all), { mode: 0o600 });
      collections.push({ name, documents: found.length, bytes: all.length, sha256: sha(all), indexes: await db.collection(name).indexes() });
    }
  } finally {
    await session.endSession();
  }
  // Written last: its presence says the rest is complete.
  fs.writeFileSync(path.join(folder, 'manifest.json'), JSON.stringify({ database: db.databaseName, at: at.toISOString(), collections } satisfies Manifest, null, 2), { mode: 0o600 });
  check(folder);
  return { folder, collections };
};

/** Reads a backup from the disk again and compares it with its manifest. */
export const check = (folder: string) => {
  const file = path.join(folder, 'manifest.json');
  if (!fs.existsSync(file)) throw new Error(`${folder} is not a complete backup`);
  const manifest: Manifest = JSON.parse(fs.readFileSync(file, 'utf8'));
  const parts = manifest.collections.map((c) => {
    const all = zlib.gunzipSync(fs.readFileSync(path.join(folder, fileOf(c.name))));
    const docs = split(all);
    if (sha(all) !== c.sha256 || docs.length !== c.documents) throw new Error(`${c.name} in ${folder} is damaged`);
    return { ...c, docs };
  });
  return { manifest, parts };
};

/** Puts a backup into an empty database. Never writes over anything. `skip`: collections to leave out. */
export const restore = async (folder: string, db: Db, skip: string[] = []) => {
  const { parts } = check(folder);
  const there = await names(db);
  for (const name of there) if (await db.collection(name).findOne({})) throw new Error(`${db.databaseName} is not empty (${name}). Restore into a new database.`);
  for (const c of parts.filter((p) => !skip.includes(p.name))) {
    if (!there.includes(c.name)) await db.createCollection(c.name);
    for (let i = 0; i < c.docs.length; i += 500) {
      // Numbers and dates keep the exact kind they had.
      await db.collection(c.name).insertMany(c.docs.slice(i, i + 500).map((d) => BSON.deserialize(d, { promoteValues: false, promoteBuffers: false })), { ordered: true });
    }
    for (const { key, name, v, ns, ...options } of c.indexes) if (name !== '_id_') await db.collection(c.name).createIndex(key, { name, ...options });
    const back = Buffer.concat((await db.collection(c.name).find({}, { raw: true }).sort({ $natural: 1 }).toArray()) as unknown as Buffer[]);
    if (sha(back) !== c.sha256) {
      // The order may differ; every document must still be there, byte for byte.
      const sums = (list: Buffer[]) => list.map(sha).sort().join();
      if (sums(split(back)) !== sums(c.docs)) throw new Error(`${c.name} did not come back the same`);
    }
  }
  return parts.filter((p) => !skip.includes(p.name)).map((p) => ({ name: p.name, documents: p.documents }));
};

/** Deletes the oldest complete backups of a database beyond the newest `keep`. */
export const prune = (root: string, database: string, keep: number) => {
  const mine = fs.readdirSync(root).filter((n) => new RegExp(`^${database.replace(/[^\w-]/g, '\\$&')}-\\d{4}-\\d\\d-\\d\\dT[\\d-]+Z$`).test(n)).sort();
  const old = mine.slice(0, Math.max(0, mine.length - keep));
  for (const n of old) fs.rmSync(path.join(root, n), { recursive: true });
  return old.length;
};
