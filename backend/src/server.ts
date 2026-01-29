import dotenv from 'dotenv';
import { createServer } from 'http';
import connectDB from './config/database';
import app from './app';
import initializeSocket from './socket/socket';

// Load environment variables
dotenv.config();

const PORT = process.env.PORT || 5000;

// Connect to MongoDB (only in non-test environments)
if (process.env.NODE_ENV !== 'test') {
  connectDB();
}

// Create HTTP server
const httpServer = createServer(app);

// Initialize Socket.io (only in non-test environments)
if (process.env.NODE_ENV !== 'test') {
  initializeSocket(httpServer);
}

// Start server with error handling
const server = httpServer.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
  console.log(`📝 Environment: ${process.env.NODE_ENV || 'development'}`);
  if (process.env.NODE_ENV !== 'test') {
    console.log(`🔌 Socket.io enabled for real-time updates`);
  }
});

// Handle port already in use error
server.on('error', (err: NodeJS.ErrnoException) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`❌ Port ${PORT} is already in use.`);
    console.error(`💡 Try: lsof -ti:${PORT} | xargs kill -9`);
    console.error(`💡 Or change PORT in .env file`);
    process.exit(1);
  } else {
    console.error('❌ Server error:', err);
    process.exit(1);
  }
});

export default app;
