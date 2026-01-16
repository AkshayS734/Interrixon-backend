import dotenv from 'dotenv';
import { app } from './app';
import { connectDB } from './config/db';
import { setupSocketIO } from './realtime/socket';

// Load environment variables
dotenv.config();

const start = async () => {
  try {
    // Validate required environment variables
    if (!process.env.MONGO_URI) {
      throw new Error('MONGO_URI environment variable is required');
    }

    await connectDB();
    
    const port = Number(process.env.PORT) || 4000;
    await app.listen({ port, host: '0.0.0.0' });
    
    // Setup Socket.IO with the underlying HTTP server
    const httpServer = app.server;
    setupSocketIO(httpServer);
    
    console.log(`Backend running on http://localhost:${port}`);
    console.log(`Socket.IO ready on ws://localhost:${port}/polls`);
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
};

start();