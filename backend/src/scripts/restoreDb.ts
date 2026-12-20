/**
 * Puts a backup into an empty database on the server of MONGO_URI. It refuses one that holds anything.
 *   npm run db:restore -- <backup folder> <new db name> [--without sessions,emailcodes]
 * To go live with it: set the database name in the live server's MONGO_URI to the new one.
 */
import mongoose from 'mongoose';
import { database } from '../config/env';
import { restore } from './backup.lib';

(async () => {
  const [folder, name, flag, without] = process.argv.slice(2);
  if (!folder || !name || (flag && flag !== '--without')) throw new Error('use: npm run db:restore -- <backup folder> <new db name>');
  process.env.DB_NAME ||= name;
  await mongoose.connect(database().uri, { autoIndex: false, autoCreate: false });
  const done = await restore(folder, mongoose.connection.getClient().db(name) as any, without?.split(',') ?? []);
  for (const c of done) if (c.documents) console.log(`  ${c.name}: ${c.documents}`);
  console.log(`Restored into ${name}. Every document was compared with the backup.`);
  await mongoose.disconnect();
})().catch((e) => {
  console.error(`Not restored: ${e.message}`);
  process.exit(1);
});
