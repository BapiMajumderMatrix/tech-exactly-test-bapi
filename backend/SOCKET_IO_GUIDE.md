# Socket.io Real-time Updates Guide

## Overview

Socket.io is integrated into the Express server to provide real-time updates for inventory management. It runs on the **same port** as the HTTP server (default: 5000).

## Architecture

- **No separate server**: Socket.io attaches to the existing Express HTTP server
- **Same port**: Uses `PORT` environment variable (default: 5000)
- **Same process**: Runs in the same Node.js process as Express
- **Automatic**: Starts automatically with `npm run dev` or `npm start`

## Starting the Server

```bash
# Development
npm run dev

# Production
npm start
```

Socket.io will automatically start with the Express server. No separate command needed.

## Client Connection

### Frontend (React/JavaScript)

```javascript
import { io } from 'socket.io-client';

// Connect with JWT token
const socket = io('http://localhost:5000', {
  auth: {
    token: 'your-jwt-token-here'
  },
  transports: ['websocket', 'polling']
});

// Listen for connection
socket.on('connected', (data) => {
  console.log('Connected to real-time updates:', data);
});

// Listen for stock updates
socket.on('stock-updated', (data) => {
  console.log('Stock updated:', data);
  // Update UI with new stock levels
});

// Listen for new orders
socket.on('order-created', (data) => {
  console.log('New order created:', data);
});

// Listen for PO status updates
socket.on('po-status-updated', (data) => {
  console.log('PO status updated:', data);
});

// Listen for PO received
socket.on('po-received', (data) => {
  console.log('PO received:', data);
});

// Listen for low stock alerts
socket.on('low-stock-alert', (data) => {
  console.log('Low stock alert:', data);
});

// Handle disconnection
socket.on('disconnect', (reason) => {
  console.log('Disconnected:', reason);
});
```

## Authentication

Socket.io connections require JWT authentication:

1. Client sends JWT token in connection handshake
2. Server validates token and extracts `tenantId`
3. Client is automatically joined to tenant-specific room: `tenant:${tenantId}`
4. Client only receives events for their tenant

## Events

### Server → Client Events

#### `connected`
Emitted when client successfully connects.

```javascript
{
  message: 'Connected to real-time updates',
  tenantId: '...',
  userId: '...'
}
```

#### `stock-updated`
Emitted when stock level changes (purchase, sale, return, adjustment).

```javascript
{
  productId: '...',
  variantSku: 'SKU-123',
  previousStock: 50,
  newStock: 45,
  movementType: 'sale',
  timestamp: '2024-01-01T12:00:00.000Z'
}
```

#### `order-created`
Emitted when a new order is created.

```javascript
{
  orderId: '...',
  userId: '...',
  status: 'Pending',
  totalAmount: 299.99,
  itemCount: 3,
  timestamp: '2024-01-01T12:00:00.000Z'
}
```

#### `order-status-updated`
Emitted when order status changes.

```javascript
{
  orderId: '...',
  previousStatus: 'Pending',
  newStatus: 'Processing',
  timestamp: '2024-01-01T12:00:00.000Z'
}
```

#### `po-status-updated`
Emitted when Purchase Order status changes.

```javascript
{
  poId: '...',
  previousStatus: 'Draft',
  newStatus: 'Sent',
  supplierId: '...',
  timestamp: '2024-01-01T12:00:00.000Z'
}
```

#### `po-received`
Emitted when Purchase Order is received (stock updated).

```javascript
{
  poId: '...',
  supplierId: '...',
  itemsReceived: 5,
  timestamp: '2024-01-01T12:00:00.000Z'
}
```

#### `low-stock-alert`
Emitted when item goes below threshold (future enhancement).

```javascript
{
  productId: '...',
  productName: 'Product Name',
  variantSku: 'SKU-123',
  currentStock: 5,
  threshold: 10,
  timestamp: '2024-01-01T12:00:00.000Z'
}
```

## Tenant Isolation

- Each tenant has its own room: `tenant:${tenantId}`
- Clients automatically join their tenant room on connection
- Events are only emitted to the relevant tenant room
- No cross-tenant data leakage

## Error Handling

If Socket.io emit fails, it won't affect the API operation:
- Stock updates still complete successfully
- Orders still get created
- PO status updates still save
- Errors are logged but don't break functionality

## Testing

Socket.io is disabled in test environment (`NODE_ENV=test`) to avoid conflicts with test suites.

## Environment Variables

```env
PORT=5000                    # HTTP and Socket.io port
FRONTEND_URL=http://localhost:5173  # CORS origin for Socket.io
```

## Troubleshooting

### Connection fails
- Check JWT token is valid
- Verify CORS settings match frontend URL
- Check server logs for authentication errors

### No events received
- Verify client is connected (`connected` event received)
- Check tenantId matches your account
- Verify events are being emitted (check server logs)

### Port already in use
```bash
npm run kill-port
# Or manually:
lsof -ti:5000 | xargs kill -9
```
