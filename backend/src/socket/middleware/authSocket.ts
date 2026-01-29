import { Socket } from 'socket.io';
import { ExtendedError } from 'socket.io/dist/namespace';
import { verifyAccessToken } from '../../utils/jwt';
import { JWTPayload } from '../../types';

/**
 * Socket.io authentication middleware
 * Validates JWT token and attaches user/tenant info to socket
 */
export const authenticateSocket = async (
  socket: Socket,
  next: (err?: ExtendedError) => void
) => {
  try {
    // Get token from handshake auth or query
    const token =
      socket.handshake.auth?.token || socket.handshake.query?.token;

    if (!token || typeof token !== 'string') {
      return next(new Error('Authentication token required'));
    }

    // Verify token
    const decoded = verifyAccessToken(token) as JWTPayload;

    if (!decoded || !decoded.tenantId) {
      return next(new Error('Invalid token'));
    }

    // Attach user info to socket
    socket.data.user = decoded;
    socket.data.tenantId = decoded.tenantId;
    socket.data.userId = decoded.userId;

    next();
  } catch (error: any) {
    next(new Error(`Authentication failed: ${error.message}`));
  }
};
