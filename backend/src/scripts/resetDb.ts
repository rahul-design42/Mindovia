/**
 * Deletes everything in the database in MONGO_URI. The app rebuilds its indexes when it starts.
 *   npm run db:reset                 shows what would be deleted, deletes nothing
 *   npm run db:reset -- <db name>    deletes it all
 */
import dotenv from 'dotenv';
import mongoose from 'mongoose';

dotenv.config();

(async () => {
  const uri = process.env.MONGO_URI;
  if (!uri) throw new Error('MONGO_URI is not set');
  await mongoose.connect(uri);
  const db = mongoose.connection.db!;
  const names = (await db.listCollections({}, { nameOnly: true }).toArray())
    .map((x) => x.name)
    .filter((name) => !name.startsWith('system.'));
  console.log(`Server: ${mongoose.connection.host}\nDatabase: ${db.databaseName}`);
  for (const name of names) console.log(`  ${name}: ${await db.collection(name).countDocuments()}`);

  if (process.argv[2] !== db.databaseName) {
    console.log(`\nNothing was deleted. To delete all of it, run:\n  npm run db:reset -- ${db.databaseName}`);
  } else {
    for (const name of names) await db.collection(name).drop();
    console.log(`\nDeleted ${names.length} collections.`);
  }
  await mongoose.disconnect();
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
