# Multi-Tenant Inventory Management System

A SaaS platform where multiple businesses (tenants) manage inventory, suppliers, and orders independently with complete data isolation.

## Tech Stack

### Backend
- **Runtime:** Node.js with TypeScript
- **Framework:** Express.js
- **Database:** MongoDB with Mongoose
- **Authentication:** JWT (JSON Web Tokens)
- **Real-time:** Socket.io
- **Validation:** Express Validator

### Frontend
- **Framework:** React 18 with TypeScript
- **Build Tool:** Vite
- **State Management:** Zustand
- **Routing:** React Router v6
- **Styling:** Tailwind CSS
- **Charts:** Chart.js
- **Forms:** React Hook Form + Zod

## Project Structure

```
tech-exactly-test/
├── backend/           # Express API server
│   ├── src/
│   │   ├── config/   # Configuration files
│   │   ├── controllers/  # Route controllers
│   │   ├── middleware/   # Express middleware
│   │   ├── models/       # Mongoose models
│   │   ├── routes/       # API routes
│   │   ├── scripts/      # Seed scripts
│   │   ├── socket/       # Socket.io handlers
│   │   ├── types/        # TypeScript types
│   │   └── utils/        # Utility functions
│   └── package.json
├── frontend/         # React application
│   ├── src/
│   │   ├── components/   # React components
│   │   ├── pages/        # Page components
│   │   ├── store/        # Zustand stores
│   │   ├── services/     # API services
│   │   ├── types/        # TypeScript types
│   │   └── utils/        # Utility functions
│   └── package.json
├── ARCHITECTURE.md   # Architecture documentation
├── DEVELOPMENT_PLAN.md  # Development plan
└── README.md         # This file
```

## Setup Instructions

### Prerequisites
- Node.js 18+ and npm
- MongoDB 6+ (local or MongoDB Atlas)

### Backend Setup

1. Navigate to backend directory:
```bash
cd backend
```

2. Install dependencies:
```bash
npm install
```

3. Create `.env` file from `.env.example`:
```bash
cp .env.example .env
```

4. Update `.env` with your MongoDB connection string and JWT secrets.

5. Run development server:
```bash
npm run dev
```

6. Seed database (optional):
```bash
npm run seed
```

### Frontend Setup

1. Navigate to frontend directory:
```bash
cd frontend
```

2. Install dependencies:
```bash
npm install
```

3. Create `.env` file from `.env.example`:
```bash
cp .env.example .env
```

4. Run development server:
```bash
npm run dev
```

## Features

### Core Features
- ✅ Multi-tenant architecture with data isolation
- ✅ User authentication and role-based access control (Owner/Manager/Staff)
- ✅ Product management with variants (sizes, colors, etc.)
- ✅ Stock tracking and movement history
- ✅ Supplier management
- ✅ Purchase Orders with status workflow
- ✅ Sales Orders with concurrent handling
- ✅ Dashboard with analytics
- ✅ Real-time updates via Socket.io
- ✅ Smart low-stock alerts (considering pending POs)

### Advanced Features
- ✅ Concurrent order processing
- ✅ Stock validation (prevent negative stock)
- ✅ Partial order fulfillment
- ✅ Purchase order partial deliveries
- ✅ Price variance handling

## Test Credentials

_Will be added after seed script is created_

## API Documentation

_Will be added after API implementation_

## Development Status

🚧 **In Progress** - Currently in Phase 1: Project Setup & Architecture Planning

See [DEVELOPMENT_PLAN.md](./DEVELOPMENT_PLAN.md) for detailed progress.

## Architecture

See [ARCHITECTURE.md](./ARCHITECTURE.md) for detailed architectural decisions and rationale.

## License

ISC
