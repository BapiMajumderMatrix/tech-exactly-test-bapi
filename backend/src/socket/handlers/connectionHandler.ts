import { Server as SocketServer } from 'socket.io';
import { Socket } from 'socket.io';

/**
 * Handle Socket.io connections
 */
export const handleConnection = (_io: SocketServer, socket: Socket) => {
  const tenantId = socket.data.tenantId;
  const userId = socket.data.userId;
  const userEmail = socket.data.user?.email;

  if (!tenantId) {
    socket.disconnect();
    return;
  }

  // Join tenant-specific room
  const tenantRoom = `tenant:${tenantId}`;
  socket.join(tenantRoom);

  console.log(
    `✅ Socket connected: User ${userEmail} (${userId}) joined tenant room: ${tenantRoom}`
  );

  // Handle disconnection
  socket.on('disconnect', (reason) => {
    console.log(
      `❌ Socket disconnected: User ${userEmail} (${userId}) - Reason: ${reason}`
    );
  });

  // Handle errors
  socket.on('error', (error) => {
    console.error(`❌ Socket error for user ${userEmail}:`, error);
  });

  // Optional: Send welcome message
  socket.emit('connected', {
    message: 'Connected to real-time updates',
    tenantId,
    userId,
  });
};
