import env from './config/env.js';
import { createApp } from './app.js';
import { connectDatabase, closeDatabase } from './config/database.js';

let server = null;

export async function startServer() {
  try {
    console.log('====================================================');
    console.log('Starting Cloudinary & MongoShard Backend Server...');
    console.log('====================================================');

    // 1. Connect to MongoShard cluster
    await connectDatabase();

    // 2. Initialize Express application
    const app = createApp();

    // 3. Start listening
    server = app.listen(env.PORT, () => {
      console.log(`Server listening on http://localhost:${env.PORT}`);
      console.log(`API Explorer / Overview: http://localhost:${env.PORT}/api`);
      console.log(`Complete API Contracts:   http://localhost:${env.PORT}/api/docs`);
      console.log(`Health Check:             http://localhost:${env.PORT}/api/health`);
      console.log('====================================================');
    });

    return server;
  } catch (error) {
    console.error('Fatal error during server startup:', error);
    process.exit(1);
  }
}

// Graceful shutdown handling
async function shutdown(signal) {
  console.log(`\nReceived ${signal}. Shutting down gracefully...`);
  if (server) {
    server.close(async () => {
      console.log('[Server] HTTP listener closed.');
      await closeDatabase();
      console.log('[Server] Graceful shutdown completed.');
      process.exit(0);
    });
  } else {
    await closeDatabase();
    process.exit(0);
  }
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

// If run directly via node src/server.js
if (import.meta.url === `file://${process.argv[1].replace(/\\/g, '/')}`) {
  startServer();
}
