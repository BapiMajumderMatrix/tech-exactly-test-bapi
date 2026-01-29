# Inventory Management – Frontend

React + Vite + TypeScript frontend for the multi-tenant inventory system.

## Setup

```bash
npm install
cp .env.example .env
# Edit .env if needed (defaults point to localhost:5000)
```

## Run

```bash
# Development (with backend on port 5000)
npm run dev
# App: http://localhost:3000
# API requests are proxied to http://localhost:5000
```

## Auth flow

- **Login** (`/login`): email + password → JWT stored in Zustand (persisted).
- **Register** (`/register`): email, password, name, **Organization ID** (tenantId from admin).
- **Protected routes**: unauthenticated users are redirected to `/login`.
- **Token refresh**: axios interceptor refreshes access token on 401 and retries.

## Structure

- `src/lib/api.ts` – axios instance, auth header + refresh interceptor
- `src/stores/authStore.ts` – Zustand auth state (user, tokens, persist)
- `src/services/authService.ts` – login, register, getMe
- `src/components/ProtectedRoute.tsx` – guard for authenticated routes
- `src/pages/` – Login, Register, Dashboard, NotFound

## Scripts

- `npm run dev` – start dev server
- `npm run build` – production build
- `npm run preview` – preview production build
- `npm run lint` / `lint:fix` / `format` – lint and format
