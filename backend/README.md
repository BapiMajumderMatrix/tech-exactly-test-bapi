# Backend - Inventory Management System

## Quick Start

1. Install dependencies:
```bash
npm install
```

2. Create `.env` file from `.env.example`:
```bash
cp .env.example .env
```

3. Update `.env` with your MongoDB connection string and JWT secrets.

4. Start development server:
```bash
npm run dev
```

## Common Issues

### Port 5000 Already in Use

If you get `EADDRINUSE: address already in use :::5000`:

**Solution 1:** Use the kill-port script:
```bash
npm run kill-port
```

**Solution 2:** Manually kill the process:
```bash
lsof -ti:5000 | xargs kill -9
```

**Solution 3:** Change the port in `.env`:
```
PORT=5001
```

The server now shows helpful error messages if the port is in use.

## Available Scripts

- `npm run dev` - Start development server with hot reload
- `npm run build` - Build TypeScript to JavaScript
- `npm run start` - Start production server (requires build first)
- `npm run seed` - Seed database with test data
- `npm run kill-port` - Kill process on port 5000 (or specify port: `npm run kill-port 5001`)
- `npm run lint` - Run ESLint
- `npm run lint:fix` - Fix ESLint errors automatically
- `npm run format` - Format code with Prettier

## Database Seeding

To populate the database with test data:

```bash
npm run seed
```

This creates:
- 2 tenants (Acme Corporation, Tech Solutions Inc)
- Users with different roles
- Sample products with variants
- Suppliers, purchase orders, and sales orders
- Stock movement history

See test credentials in the seed script output.

## Project Structure

```
backend/
├── src/
│   ├── config/         # Configuration (database, etc.)
│   ├── controllers/    # Route controllers
│   ├── middleware/     # Express middleware (auth, tenant, etc.)
│   ├── models/         # Mongoose models
│   ├── routes/         # API routes
│   ├── scripts/        # Utility scripts (seed, etc.)
│   ├── socket/         # Socket.io handlers
│   ├── types/          # TypeScript types
│   ├── utils/          # Utility functions
│   └── server.ts       # Express app entry point
├── scripts/            # Shell scripts (kill-port, etc.)
└── package.json
```
