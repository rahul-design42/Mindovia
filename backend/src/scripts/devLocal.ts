/** Runs the server on this computer with its own local database. For development only. */
import fs from 'fs';
import path from 'path';

(async () => {
  const { MongoMemoryReplSet } = await import('mongodb-memory-server-core');
  const dbPath = path.join(__dirname, '../../.localdb');
  fs.mkdirSync(dbPath, { recursive: true });
  const db = await MongoMemoryReplSet.create({
    instanceOpts: [{ port: 27117, dbPath, storageEngine: 'wiredTiger' }],
    replSet: { count: 1, name: 'local', storageEngine: 'wiredTiger' },
    // Debian 12 builds also run on Kali, which MongoDB has no build for.
    binary: { version: '7.0.14', os: { os: 'linux', dist: 'debian', release: '12' } as any }
  });
  // Always the local database, whatever .env says.
  process.env.MONGO_URI = db.getUri('mindoviaa');
  process.env.DB_NAME = ''; // not the one .env names
  process.env.NODE_ENV = 'development';
  // Past papers straight from the project, without Firebase.
  process.env.FIREBASE_SERVICE_ACCOUNT = '';
  process.env.LIBRARY_DIR = '../papers';
  process.env.PORT = process.env.PORT || '5000';
  process.env.JWT_SECRET = process.env.JWT_SECRET || 'local-development-only';
  process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || '0'.repeat(64);
  for (const signal of ['SIGINT', 'SIGTERM'] as const) {
    process.on(signal, async () => {
      await db.stop({ doCleanup: false });
      process.exit(0);
    });
  }
  console.log(`Local database: ${process.env.MONGO_URI}`);
  await import('../server');
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
