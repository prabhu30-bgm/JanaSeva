import 'dotenv/config';
import http from 'http';
import app from './app.js';
import connectDB, { disconnectDB } from './config/db.js';
import corsOptions from './config/cors.js';
import { initSocket } from './sockets/socketManager.js';
import logger from './utils/logger.js';
import { autoSeedIfEmpty } from './scripts/seed.js';
import { startReservationExpiryJob, stopReservationExpiryJob } from './services/reservationService.js';
import { warmupEmailTransport } from './services/emailService.js';

const PORT = process.env.PORT || 5000;

async function startServer() {
  try {
    // 1. Connect to Database
    await connectDB();

    // 2. Check and auto-seed initial database if empty
    await autoSeedIfEmpty();

    // 3. Create HTTP Server
    const server = http.createServer(app);

    // 4. Initialize Socket.IO with CORS
    initSocket(server, corsOptions);

    // 5. Start listening
    server.listen(PORT, () => {
      logger.info(`=======================================================`);
      logger.info(`  JanaSeva Backend Server is running on port: ${PORT}`);
      logger.info(`  API Base URL: http://localhost:${PORT}/api`);
      logger.info(`  Health Check: http://localhost:${PORT}/api/health`);
      logger.info(`  Socket.IO:    http://localhost:${PORT}`);
      logger.info(`  Environment:  ${process.env.NODE_ENV || 'development'}`);
      logger.info(`=======================================================`);

      // 6. Start background automated reservation hold expiration sweeper (every 15s)
      startReservationExpiryJob(15000);

      // 7. Pre-warm SMTP transport (non-blocking)
      warmupEmailTransport();
    });

    // Graceful shutdown handling
    const gracefulShutdown = async (signal) => {
      logger.info(`Received ${signal}. Shutting down server gracefully...`);
      stopReservationExpiryJob();
      server.close(async () => {
        logger.info('HTTP and Socket server closed.');
        await disconnectDB();
        process.exit(0);
      });
    };

    process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
    process.on('SIGINT', () => gracefulShutdown('SIGINT'));
  } catch (error) {
    logger.error('Failed to start server:', error);
    process.exit(1);
  }
}

startServer();

