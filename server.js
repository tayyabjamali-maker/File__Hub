const mongoose = require('mongoose');
const app = require('./src/app');
const env = require('./src/configs/env');
const connectDB = require('./src/configs/db');

async function startServer() {
  await connectDB();

  const server = app.listen(env.port, () => {
    console.log(`Server running on http://localhost:${env.port}`);
  });

  // Stop the server in a clean way (Ctrl + C)
  function shutDown(signal) {
    console.log(`${signal} received. Shutting down...`);

    // If something keeps the server open, force exit after 5 seconds
    setTimeout(() => process.exit(1), 5000).unref();

    server.close(async () => {
      await mongoose.connection.close();
      process.exit(0);
    });
  }

  process.on('SIGINT', () => shutDown('SIGINT'));
  process.on('SIGTERM', () => shutDown('SIGTERM'));
}

// Unexpected errors: write the message and stop
process.on('unhandledRejection', (reason) => {
  console.error('Unhandled rejection:', reason && reason.message ? reason.message : reason);
  process.exit(1);
});

process.on('uncaughtException', (error) => {
  console.error('Uncaught exception:', error.message);
  process.exit(1);
});

startServer();