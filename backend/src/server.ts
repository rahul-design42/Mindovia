import app from './app';
import http from 'http';
import { initializeSocket } from './socket';
import { connectDB } from './config/db';
import { config } from './config/env';

const startServer = async () => {
  await connectDB();
  
  const server = http.createServer(app);
  initializeSocket(server);

  server.listen(config.PORT, () => {
    console.log(`Server is running on port ${config.PORT}`);
  });
};

startServer();

// Trigger restart
