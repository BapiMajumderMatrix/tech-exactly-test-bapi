import { Server as HTTPServer } from 'http';
import { Server as SocketServer } from 'socket.io';
import { io as Client, Socket as ClientSocket } from 'socket.io-client';
import { AddressInfo } from 'net';
import { createServer } from 'http';
import app from '../../app';
import initializeSocket from '../../socket/socket';
import { generateTokens } from '../../utils/jwt';
import { createTestTenant, createTestUser } from '../helpers/testHelpers';
import { UserRole } from '../../types';

describe('Socket.io Integration', () => {
  let httpServer: HTTPServer;
  let io: SocketServer;
  let clientSocket: ClientSocket;
  let serverUrl: string;
  let tenant: any;
  let user: any;
  let token: string;

  beforeAll((done) => {
    // Create HTTP server
    httpServer = createServer(app);
    
    // Initialize Socket.io
    io = initializeSocket(httpServer);

    // Start server
    httpServer.listen(() => {
      const port = (httpServer.address() as AddressInfo).port;
      serverUrl = `http://localhost:${port}`;
      done();
    });
  });

  beforeEach(async () => {
    // Create test tenant and user
    tenant = await createTestTenant('Socket Test Company');
    user = await createTestUser(tenant._id, {
      email: 'socket@test.com',
      role: UserRole.OWNER,
    });

    // Generate JWT token
    const tokens = generateTokens({
      userId: user._id.toString(),
      tenantId: tenant._id.toString(),
      email: user.email,
      role: user.role,
    });
    token = tokens.accessToken;
  });

  afterEach((done) => {
    // Disconnect client after each test
    if (clientSocket?.connected) {
      clientSocket.disconnect();
    }
    done();
  });

  afterAll((done) => {
    // Close server
    io.close();
    httpServer.close(() => {
      done();
    });
  });

  describe('Connection Authentication', () => {
    it('should connect with valid JWT token', (done) => {
      clientSocket = Client(serverUrl, {
        auth: { token },
        transports: ['websocket', 'polling'],
      });

      clientSocket.on('connect', () => {
        expect(clientSocket.connected).toBe(true);
        done();
      });

      clientSocket.on('connect_error', (error) => {
        done(error);
      });
    });

    it('should reject connection without token', (done) => {
      clientSocket = Client(serverUrl, {
        transports: ['websocket', 'polling'],
      });

      clientSocket.on('connect_error', (error) => {
        expect(error.message).toContain('Authentication token required');
        done();
      });

      clientSocket.on('connect', () => {
        done(new Error('Should not connect without token'));
      });
    });

    it('should reject connection with invalid token', (done) => {
      clientSocket = Client(serverUrl, {
        auth: { token: 'invalid-token' },
        transports: ['websocket', 'polling'],
      });

      clientSocket.on('connect_error', (error) => {
        expect(error.message).toContain('Authentication failed');
        done();
      });

      clientSocket.on('connect', () => {
        done(new Error('Should not connect with invalid token'));
      });
    });

    it('should receive connected event with user info', (done) => {
      clientSocket = Client(serverUrl, {
        auth: { token },
        transports: ['websocket', 'polling'],
      });

      clientSocket.on('connected', (data) => {
        expect(data).toHaveProperty('message');
        expect(data.tenantId).toBe(tenant._id.toString());
        expect(data.userId).toBe(user._id.toString());
        done();
      });

      clientSocket.on('connect_error', (error) => {
        done(error);
      });
    });
  });

  describe('Tenant Room Isolation', () => {
    let tenant2: any;
    let user2: any;
    let token2: string;
    let clientSocket2: ClientSocket;

    beforeEach(async () => {
      // Create second tenant
      tenant2 = await createTestTenant('Socket Test Company 2');
      user2 = await createTestUser(tenant2._id, {
        email: 'socket2@test.com',
        role: UserRole.OWNER,
      });

      const tokens2 = generateTokens({
        userId: user2._id.toString(),
        tenantId: tenant2._id.toString(),
        email: user2.email,
        role: user2.role,
      });
      token2 = tokens2.accessToken;
    });

    afterEach((done) => {
      if (clientSocket2?.connected) {
        clientSocket2.disconnect();
      }
      done();
    });

    it('should join clients to their respective tenant rooms', (done) => {
      let connectedCount = 0;

      clientSocket = Client(serverUrl, {
        auth: { token },
        transports: ['websocket', 'polling'],
      });

      clientSocket2 = Client(serverUrl, {
        auth: { token: token2 },
        transports: ['websocket', 'polling'],
      });

      const checkBothConnected = () => {
        connectedCount++;
        if (connectedCount === 2) {
          // Both clients should be in different rooms
          const tenant1Room = io.sockets.adapter.rooms.get(`tenant:${tenant._id}`);
          const tenant2Room = io.sockets.adapter.rooms.get(`tenant:${tenant2._id}`);

          expect(clientSocket.id).toBeDefined();
          expect(clientSocket2.id).toBeDefined();
          
          if (clientSocket.id && clientSocket2.id) {
            expect(tenant1Room?.has(clientSocket.id)).toBe(true);
            expect(tenant2Room?.has(clientSocket2.id)).toBe(true);
            expect(tenant1Room?.has(clientSocket2.id)).toBe(false);
            expect(tenant2Room?.has(clientSocket.id)).toBe(false);
          }

          done();
        }
      };

      clientSocket.on('connect', checkBothConnected);
      clientSocket2.on('connect', checkBothConnected);
    });
  });

  describe('Event Emission', () => {
    beforeEach((done) => {
      clientSocket = Client(serverUrl, {
        auth: { token },
        transports: ['websocket', 'polling'],
      });

      clientSocket.on('connect', () => {
        done();
      });
    });

    it('should receive stock-updated event', (done) => {
      clientSocket.on('stock-updated', (data) => {
        expect(data).toHaveProperty('productId');
        expect(data).toHaveProperty('variantSku');
        expect(data).toHaveProperty('previousStock');
        expect(data).toHaveProperty('newStock');
        expect(data).toHaveProperty('movementType');
        expect(data).toHaveProperty('timestamp');
        done();
      });

      // Emit stock update event manually for testing
      const { socketEmitter } = require('../../socket/eventEmitter');
      socketEmitter.emitStockUpdate(tenant._id.toString(), {
        productId: '507f1f77bcf86cd799439011',
        variantSku: 'TEST-SKU',
        previousStock: 50,
        newStock: 45,
        movementType: 'sale',
      });
    });

    it('should receive order-created event', (done) => {
      clientSocket.on('order-created', (data) => {
        expect(data).toHaveProperty('orderId');
        expect(data).toHaveProperty('userId');
        expect(data).toHaveProperty('status');
        expect(data).toHaveProperty('totalAmount');
        expect(data).toHaveProperty('itemCount');
        expect(data).toHaveProperty('timestamp');
        done();
      });

      const { socketEmitter } = require('../../socket/eventEmitter');
      socketEmitter.emitOrderCreated(tenant._id.toString(), {
        orderId: '507f1f77bcf86cd799439011',
        userId: user._id.toString(),
        status: 'Pending',
        totalAmount: 299.99,
        itemCount: 3,
      });
    });

    it('should receive order-status-updated event', (done) => {
      clientSocket.on('order-status-updated', (data) => {
        expect(data).toHaveProperty('orderId');
        expect(data).toHaveProperty('previousStatus');
        expect(data).toHaveProperty('newStatus');
        expect(data).toHaveProperty('timestamp');
        done();
      });

      const { socketEmitter } = require('../../socket/eventEmitter');
      socketEmitter.emitOrderStatusUpdate(tenant._id.toString(), {
        orderId: '507f1f77bcf86cd799439011',
        previousStatus: 'Pending',
        newStatus: 'Processing',
      });
    });

    it('should receive po-status-updated event', (done) => {
      clientSocket.on('po-status-updated', (data) => {
        expect(data).toHaveProperty('poId');
        expect(data).toHaveProperty('previousStatus');
        expect(data).toHaveProperty('newStatus');
        expect(data).toHaveProperty('supplierId');
        expect(data).toHaveProperty('timestamp');
        done();
      });

      const { socketEmitter } = require('../../socket/eventEmitter');
      socketEmitter.emitPOStatusUpdate(tenant._id.toString(), {
        poId: '507f1f77bcf86cd799439011',
        previousStatus: 'Draft',
        newStatus: 'Sent',
        supplierId: '507f1f77bcf86cd799439012',
      });
    });

    it('should receive po-received event', (done) => {
      clientSocket.on('po-received', (data) => {
        expect(data).toHaveProperty('poId');
        expect(data).toHaveProperty('supplierId');
        expect(data).toHaveProperty('itemsReceived');
        expect(data).toHaveProperty('timestamp');
        done();
      });

      const { socketEmitter } = require('../../socket/eventEmitter');
      socketEmitter.emitPOReceived(tenant._id.toString(), {
        poId: '507f1f77bcf86cd799439011',
        supplierId: '507f1f77bcf86cd799439012',
        itemsReceived: 5,
      });
    });
  });

  describe('Disconnection', () => {
    beforeEach((done) => {
      clientSocket = Client(serverUrl, {
        auth: { token },
        transports: ['websocket', 'polling'],
      });

      clientSocket.on('connect', () => {
        done();
      });
    });

    it('should handle client disconnection', (done) => {
      clientSocket.on('disconnect', (reason) => {
        expect(reason).toBeDefined();
        expect(clientSocket.connected).toBe(false);
        done();
      });

      clientSocket.disconnect();
    });
  });

  describe('Tenant Isolation', () => {
    let tenant2: any;
    let user2: any;
    let token2: string;
    let clientSocket2: ClientSocket;

    beforeEach(async () => {
      tenant2 = await createTestTenant('Socket Test Company 2');
      user2 = await createTestUser(tenant2._id, {
        email: 'socket2@test.com',
        role: UserRole.OWNER,
      });

      const tokens2 = generateTokens({
        userId: user2._id.toString(),
        tenantId: tenant2._id.toString(),
        email: user2.email,
        role: user2.role,
      });
      token2 = tokens2.accessToken;
    });

    afterEach((done) => {
      if (clientSocket2?.connected) {
        clientSocket2.disconnect();
      }
      done();
    });

    it('should only send events to correct tenant room', (done) => {
      let eventReceived = false;

      clientSocket = Client(serverUrl, {
        auth: { token },
        transports: ['websocket', 'polling'],
      });

      clientSocket2 = Client(serverUrl, {
        auth: { token: token2 },
        transports: ['websocket', 'polling'],
      });

      clientSocket.on('stock-updated', () => {
        eventReceived = true;
      });

      clientSocket2.on('stock-updated', () => {
        done(new Error('Tenant 2 should not receive tenant 1 events'));
      });

      const checkBothConnected = () => {
        if (clientSocket.connected && clientSocket2.connected) {
          // Emit event to tenant 1 only
          const { socketEmitter } = require('../../socket/eventEmitter');
          socketEmitter.emitStockUpdate(tenant._id.toString(), {
            productId: '507f1f77bcf86cd799439011',
            variantSku: 'TEST-SKU',
            previousStock: 50,
            newStock: 45,
            movementType: 'sale',
          });

          // Wait a bit for event propagation
          setTimeout(() => {
            expect(eventReceived).toBe(true);
            done();
          }, 100);
        }
      };

      clientSocket.on('connect', checkBothConnected);
      clientSocket2.on('connect', checkBothConnected);
    });
  });
});
