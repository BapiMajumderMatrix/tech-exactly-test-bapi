import { Server as HTTPServer } from 'http';
import { Server as SocketServer } from 'socket.io';
import { authenticateSocket } from './middleware/authSocket';
import { handleConnection } from './handlers/connectionHandler';
import { socketEmitter } from './eventEmitter';

let io: SocketServer | null = null;

/**
 * Initialize Socket.io server
 */
export const initializeSocket = (httpServer: HTTPServer): SocketServer => {
  io = new SocketServer(httpServer, {
    cors: {
      origin: process.env.FRONTEND_URL || 'http://localhost:5173',
      methods: ['GET', 'POST'],
      credentials: true,
    },
    transports: ['websocket', 'polling'],
  });

  // Authentication middleware
  io.use(authenticateSocket);

  // Connection handler
  io.on('connection', (socket) => {
    handleConnection(io!, socket);
  });

  // Initialize event emitter
  socketEmitter.initialize(io);

  console.log('🔌 Socket.io server initialized');

  return io;
};

/**
 * Get Socket.io server instance
 */
export const getIO = (): SocketServer => {
  if (!io) {
    throw new Error('Socket.io not initialized. Call initializeSocket first.');
  }
  return io;
};

export default initializeSocket;
