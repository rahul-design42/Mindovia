import app from './app';
import http from 'http';
import { initializeSocket } from './socket';
import { connectDB, prepareDatabase } from './config/db';
import { config, missingParts } from './config/env';
import { upgradeInstitutions } from './services/institution.service';
import { runPermanentDeletionJob } from './jobs/cleanup.job';
import { purgeKeptMessages } from './modules/chat/chat.service';
import { ExamEngine } from './modules/exam/services/exam-engine.service';
import { FeesService } from './services/fees.service';
import { Platform } from './modules/admin/platform.service';

const startServer = async () => {
  for (const line of missingParts()) console.error(`WARNING: ${line}`);
  await connectDB();
  for (const f of await prepareDatabase()) {
    console.error(f.message);
    void Platform.recordError('server', { message: f.message, where: 'start' });
  }
  await upgradeInstitutions().catch((e) => console.error('Could not bring institutions up to date', e));
  
  const server = http.createServer(app);
  initializeSocket(server);

  // Remove accounts whose waiting period is over, and copies of deleted messages past their time: now, then every 6 hours.
  const clean = () => {
    void runPermanentDeletionJob();
    purgeKeptMessages().catch((e) => console.error('Old message copies were not removed:', e));
  };
  clean();
  setInterval(clean, 6 * 3600_000).unref();

  // Exams end, and results come out, at their time. A round that takes long is not overtaken by the next.
  let busy = false;
  const keepTime = async () => {
    if (busy) return;
    busy = true;
    try {
      await ExamEngine.keepTime();
    } catch (e) {
      console.error('Exams were not brought up to date:', e);
    } finally {
      busy = false;
    }
  };
  void keepTime();
  setInterval(keepTime, 30_000).unref();

  // Fees that fall due: looked at every hour, each reminder goes out once.
  let reminding = false;
  const remind = async () => {
    if (reminding) return;
    reminding = true;
    try {
      await FeesService.remindAll();
    } catch (e) {
      console.error('Fee reminders were not sent:', e);
    } finally {
      reminding = false;
    }
  };
  void remind();
  setInterval(remind, 3600_000).unref();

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

