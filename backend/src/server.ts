import app from './app';
import http from 'http';
import { initializeSocket } from './socket';
import { connectDB } from './config/db';
import { config } from './config/env';
import { runPermanentDeletionJob } from './jobs/cleanup.job';

const startServer = async () => {
  await connectDB();
  
  const server = http.createServer(app);
  initializeSocket(server);

  // Remove accounts whose waiting period is over: now, then every 6 hours.
  runPermanentDeletionJob();
  setInterval(runPermanentDeletionJob, 6 * 3600_000).unref();

  server.listen(config.PORT, () => {
    console.log(`Server is running on port ${config.PORT}`);
  });
};

startServer();

