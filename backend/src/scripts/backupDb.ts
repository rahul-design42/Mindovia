/**
 * Saves a copy of the live database in backend/backups. It only reads from the database.
 *   npm run db:backup                 the live database (the one MONGO_URI names)
 *   npm run db:backup -- <db name>    another one on the same server
 * The newest 14 copies are kept.
 */
import path from 'path';
import mongoose from 'mongoose';
import { database } from '../config/env';
import { backup, prune } from './backup.lib';

const BACKUPS = path.join(__dirname, '../../backups');
const KEEP = 14;

(async () => {
  process.env.DB_NAME ||= '-'; // not used here: the name comes from MONGO_URI or the command
  const { uri } = database();
  await mongoose.connect(uri, { autoIndex: false, autoCreate: false });
  const client = mongoose.connection.getClient();
  const db = client.db(process.argv[2] || mongoose.connection.name);
  const { folder, collections } = await backup(client as any, db as any, BACKUPS);
  const total = collections.reduce((n, c) => n + c.documents, 0);
  if (!total) throw new Error(`${db.databaseName} is empty. Is that the right name?`);
  for (const c of collections) if (c.documents) console.log(`  ${c.name}: ${c.documents}`);
  console.log(`Saved ${total} documents of ${db.databaseName} and read them back from the disk:\n  ${folder}`);
  const gone = prune(BACKUPS, db.databaseName, KEEP);
  if (gone) console.log(`Removed ${gone} older ${gone === 1 ? 'copy' : 'copies'}.`);
  await mongoose.disconnect();
})().catch((e) => {
  console.error(`No backup was made: ${e.message}`);
  process.exit(1);
});
