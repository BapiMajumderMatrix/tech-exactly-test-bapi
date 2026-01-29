# Setup and Start Instructions

This guide walks you through setting up and running the multi-tenant inventory management application (backend + frontend) on your machine.

---

## Prerequisites

- **Node.js** 18.x or 20.x (LTS recommended)
- **npm** 9.x or later (or yarn/pnpm)
- **MongoDB** 6.x (running locally or a connection string for a remote instance)

Check versions:

```bash
node -v   # e.g. v20.x.x
npm -v    # e.g. 9.x or 10.x
mongod --version   # if installed locally
```

---

## 1. Clone and install dependencies

From the project root:

```bash
# Backend
cd backend
npm install

# Frontend (from project root)
cd ../frontend
npm install
```

---

## 2. Environment configuration

### Backend

In the `backend` folder, create a `.env` file (you can copy from `.env.example`):

```bash
cd backend
cp .env.example .env
```

Edit `.env` with your values. Minimum for local development:

| Variable | Description | Example (local) |
|----------|-------------|-----------------|
| `PORT` | API server port | `5000` |
| `NODE_ENV` | Environment | `development` |
| `MONGODB_URI` | MongoDB connection string | `mongodb://localhost:27017/inventory-management` |
| `JWT_SECRET` | Secret for access tokens | Any long random string |
| `JWT_REFRESH_SECRET` | Secret for refresh tokens | Any long random string |
| `CORS_ORIGIN` | Allowed frontend origin | `http://localhost:5173` (Vite default) |

**Important:** Set `CORS_ORIGIN=http://localhost:5173` so the Vite dev server can call the API.

### Frontend

In the `frontend` folder, create a `.env` file (optional; defaults work if backend runs on 5000):

```bash
cd frontend
cp .env.example .env
```

Typical `.env` for local dev:

```env
VITE_API_URL=http://localhost:5000/api
VITE_SOCKET_URL=http://localhost:5000
```

---

## 3. Database and seed data

Ensure MongoDB is running, then seed the database from the **backend** directory:

```bash
cd backend
npm run seed
```

This will:

- Clear existing data in the database
- Create 3 tenants, users, suppliers, products, purchase orders, sales orders, and stock movements
- Print test credentials in the terminal

Keep that terminal output handy for logging in.

---

## 4. Start the application

You need two terminals: one for the backend, one for the frontend.

### Terminal 1 – Backend

```bash
cd backend
npm run dev
```

You should see something like:

- `MongoDB connected successfully`
- `Server running on port 5000`

### Terminal 2 – Frontend

```bash
cd frontend
npm run dev
```

You should see the local URL (usually `http://localhost:5173`). Open that URL in your browser.

---

## 5. Log in and use the app

Use any of the seeded accounts. All use password: **`password123`**.

| Tenant | Role | Email | Password |
|--------|------|--------|----------|
| **Acme Corporation** | Owner | owner@acme.com | password123 |
| **Acme Corporation** | Manager | manager@acme.com | password123 |
| **Acme Corporation** | Staff | staff@acme.com | password123 |
| **Tech Solutions Inc** | Owner | owner@techsolutions.com | password123 |
| **Tech Solutions Inc** | Manager | manager@techsolutions.com | password123 |
| **Retail Plus Ltd** | Owner | owner@retailplus.com | password123 |
| **Retail Plus Ltd** | Manager | manager@retailplus.com | password123 |

After login you can use:

- **Dashboard** – Summary cards, top sellers, stock movement chart
- **Products** – List, add, edit, variants, stock
- **Suppliers** – List, add, edit
- **Purchase orders** – List, create, view, receive
- **Orders** – List and manage sales orders

---

## 6. Optional: production build and run

### Backend

```bash
cd backend
npm run build
npm start
```

Ensure `NODE_ENV=production` and production values for `MONGODB_URI`, `JWT_SECRET`, `JWT_REFRESH_SECRET`, and `CORS_ORIGIN` in `.env`.

### Frontend

```bash
cd frontend
npm run build
npm run preview
```

Set `VITE_API_URL` and `VITE_SOCKET_URL` to your production API URL before building.

---

## Troubleshooting

| Issue | What to check |
|-------|----------------|
| **"Invalid tenantId" or auth errors** | Log out and log in again. Ensure backend returns `tenantId` as a string in auth responses. |
| **CORS errors in browser** | Backend `.env`: `CORS_ORIGIN=http://localhost:5173` (or your frontend origin). Restart backend. |
| **MongoDB connection failed** | MongoDB is running; `MONGODB_URI` in `backend/.env` is correct (host, port, database name). |
| **Empty dashboard / no data** | Run `npm run seed` from the `backend` folder and refresh the app. |
| **Port already in use** | Change `PORT` in `backend/.env` or stop the process using port 5000 (e.g. `npm run kill-port` in backend if available). |

---

## Quick reference

| Task | Command | Where |
|------|---------|--------|
| Install backend deps | `npm install` | `backend/` |
| Install frontend deps | `npm install` | `frontend/` |
| Seed database | `npm run seed` | `backend/` |
| Run backend dev | `npm run dev` | `backend/` |
| Run frontend dev | `npm run dev` | `frontend/` |
| Backend tests | `npm test` | `backend/` |
