import app from './app';
import http from 'http';
import { initializeSocket } from './socket';
import { connectDB } from './config/db';
import { config } from './config/env';
import { upgradeInstitutions } from './services/institution.service';
import { runPermanentDeletionJob } from './jobs/cleanup.job';
import { Platform } from './modules/admin/platform.service';

const startServer = async () => {
  await connectDB();
  await upgradeInstitutions().catch((e) => console.error('Could not bring institutions up to date', e));
  
  const server = http.createServer(app);
  initializeSocket(server);

  // Remove accounts whose waiting period is over: now, then every 6 hours.
  runPermanentDeletionJob();
  setInterval(runPermanentDeletionJob, 6 * 3600_000).unref();

  server.listen(config.PORT, () => {
    console.log(`Server is running on port ${config.PORT}`);
  });
};

// A fault nothing caught is written down for the admins instead of passing unseen. The server keeps running.
process.on('unhandledRejection', (reason: any) => {
  console.error('Unhandled rejection:', reason);
  void Platform.recordError('server', { message: reason?.message ?? String(reason), stack: reason?.stack, where: 'background' });
});

startServer().catch((e) => {
  console.error('The server could not start:', e);
  process.exit(1);
});

